"""Turns small GLSL functions into Blender shader nodes, so that Blender users get the same marks as the web page.

Only the part of GLSL that the layers in src/shaders use: numbers, vectors, bounded loops, if, and calls to other
functions. Every vector is worked on one component at a time. Functions with more than one statement become node groups
of their own. Anything else raises Unsupported with the reason, never a wrong picture.
"""
import math
import re

import bpy

TOKEN = re.compile(r'\s*(?://[^\n]*|/\*.*?\*/|((?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*)|(<<|>>|<=|>=|==|!=|&&|\|\||\+=|-=|\*=|/=|\+\+|--|[-+*/%<>=!?:;,.(){}\[\]&|^]))', re.S)
SIZES = {'float': 1, 'int': 1, 'bool': 1, 'vec2': 2, 'vec3': 3, 'vec4': 4, 'ivec2': 2, 'ivec3': 3}
SWIZZLE = {**{c: i for i, c in enumerate('xyzw')}, **{c: i for i, c in enumerate('rgba')}}
LEVELS = [('||',), ('&&',), ('|',), ('^',), ('&',), ('==', '!='), ('<', '>', '<=', '>='), ('<<', '>>'), ('+', '-'), ('*', '/', '%')]
INTEGER_BITS = 4     # bit operations are only used on small numbers (dither tables)


class Unsupported(Exception):
    """This GLSL has no counterpart in Blender's nodes."""


class Value:
    """A number or vector: one float or one node socket per component."""
    def __init__(self, parts, whole=False):
        self.parts = list(parts)
        self.whole = whole      # an int: division rounds

    def __len__(self):
        return len(self.parts)


# ---- reading GLSL ----------------------------------------------------------------------------------------------------

class Parser:
    """Reads GLSL into nested tuples."""
    def __init__(self, text):
        self.tokens = []
        at = 0
        text = text.rstrip()
        while at < len(text):
            match = TOKEN.match(text, at)
            if not match:
                raise Unsupported(f'cannot read: {text[at:at + 30]!r}')
            at = match.end()
            number, name, sign = match.groups()
            if number:
                self.tokens.append(('number', number))
            elif name:
                self.tokens.append(('name', name))
            elif sign:
                self.tokens.append(('sign', sign))
        self.at = 0

    def peek(self, ahead=0):
        return self.tokens[self.at + ahead][1] if self.at + ahead < len(self.tokens) else None

    def take(self, wanted=None):
        token = self.peek()
        if token is None or (wanted and token != wanted):
            raise Unsupported(f'expected {wanted}, found {token}')
        self.at += 1
        return token

    def accept(self, token):
        if self.peek() != token:
            return False
        self.at += 1
        return True

    def statements(self, end=None):
        found = []
        while self.peek() != end:
            found.append(self.statement())
        return found

    def block(self):
        if self.accept('{'):
            body = self.statements('}')
            self.take('}')
            return body
        return [self.statement()]

    def statement(self):
        if self.peek() == '{':
            return ('block', self.block())
        if self.accept(';'):
            return ('block', [])
        if self.accept('if'):
            self.take('(')
            test = self.expression()
            self.take(')')
            then = self.block()
            return ('if', test, then, self.block() if self.accept('else') else [])
        if self.accept('for'):
            self.take('(')
            start = self.simple()
            test = self.expression()
            self.take(';')
            step = self.assignment()
            self.take(')')
            return ('for', start, test, step, self.block())
        if self.accept('return'):
            value = self.expression()
            self.take(';')
            return ('return', value)
        return self.simple()

    def simple(self):
        self.accept('const')
        if self.peek() in SIZES and self.peek(1) != '(':
            kind = self.take()
            items = []
            while True:
                name = self.take()
                items.append((name, self.ternary() if self.accept('=') else None))
                if not self.accept(','):
                    break
            self.take(';')
            return ('declare', kind, items)
        if self.accept('continue'):
            self.take(';')
            return ('continue',)
        if self.peek() in ('break', 'discard', 'while', 'do', 'switch'):
            raise Unsupported(f'{self.peek()} has no counterpart in nodes')
        result = self.assignment()
        self.take(';')
        return result

    def assignment(self):
        target = self.postfix()
        for sign in ('=', '+=', '-=', '*=', '/='):
            if self.accept(sign):
                value = self.ternary()
                return ('assign', target, value if sign == '=' else ('op', sign[0], target, value))
        for sign in ('++', '--'):
            if self.accept(sign):
                return ('assign', target, ('op', sign[0], target, ('int', 1)))
        raise Unsupported(f'expected an assignment, found {self.peek()}')

    def expression(self):
        return self.ternary()

    def ternary(self):
        test = self.binary(0)
        if not self.accept('?'):
            return test
        yes = self.ternary()
        self.take(':')
        return ('choose', test, yes, self.ternary())

    def binary(self, level):
        if level == len(LEVELS):
            return self.unary()
        left = self.binary(level + 1)
        while self.peek() in LEVELS[level]:
            left = ('op', self.take(), left, self.binary(level + 1))
        return left

    def unary(self):
        if self.accept('-'):
            return ('op', '-', ('int', 0), self.unary())
        if self.accept('!'):
            return ('op', '-', ('int', 1), self.unary())
        self.accept('+')
        return self.postfix()

    def postfix(self):
        kind, token = self.tokens[self.at]
        if self.accept('('):
            value = self.expression()
            self.take(')')
        elif kind == 'number':
            self.at += 1
            value = ('int', int(token)) if token.isdigit() else ('number', float(token))
        else:
            self.at += 1
            value = ('call', token, self.arguments()) if self.accept('(') else ('name', token)
        while self.peek() in ('.', '['):
            if self.accept('['):
                value = ('index', value, self.expression())
                self.take(']')
            else:
                self.take('.')
                value = ('field', value, self.take())
        return value

    def arguments(self):
        found = []
        while not self.accept(')'):
            found.append(self.ternary())
            self.accept(',')
        return found


def without_continue(body):
    """`if (a) continue; rest` says the same as `if (a) {} else { rest }`."""
    for i, item in enumerate(body):
        if item[0] == 'if' and item[2] == [('continue',)] and not item[3]:
            return [*body[:i], ('if', item[1], [], without_continue(body[i + 1:]))]
    return body


def read_functions(source):
    """name -> (return type, [(type, name)], body) for each function in the source."""
    found = {}
    for match in re.finditer(r'^(float|vec[234]) (\w+)\(([^)]*)\) \{', source, re.M):
        depth, end = 0, match.end() - 1
        while True:
            depth += {'{': 1, '}': -1}.get(source[end], 0)
            end += 1
            if depth == 0:
                break
        arguments = [tuple(part.split()) for part in match[3].split(',') if part.strip()]
        if any(len(argument) != 2 for argument in arguments):
            continue                 # functions with `out` arguments read the finished picture; nodes cannot
        found[match[2]] = (match[1], arguments, source[match.end():end - 1])
    return found


# ---- writing nodes ---------------------------------------------------------------------------------------------------

class Graph:
    """Adds math nodes to one node tree. Known numbers are worked out here, and equal nodes are shared."""
    def __init__(self, tree):
        self.tree = tree
        self.known = {}
        self.count = 0

    def node(self, kind, **settings):
        node = self.tree.nodes.new(kind)
        for name, value in settings.items():
            setattr(node, name, value)
        node.location = (self.count // 24 * 190, -(self.count % 24) * 160)
        node.hide = kind == 'ShaderNodeMath'
        self.count += 1
        return node

    def link(self, value, socket):
        if isinstance(value, (int, float)):
            socket.default_value = value
        else:
            self.tree.links.new(value, socket)

    def math(self, operation, *inputs, clamp=False):
        inputs = [float(v) if isinstance(v, (int, float)) else v for v in inputs]
        if all(isinstance(v, float) for v in inputs):
            result = FOLD[operation](*inputs)
            return min(max(result, 0.0), 1.0) if clamp else result
        key = (operation, clamp, *(v if isinstance(v, float) else (v.node.name, v.identifier) for v in inputs))
        if key not in self.known:
            node = self.node('ShaderNodeMath', operation=operation, use_clamp=clamp)
            for value, socket in zip(inputs, node.inputs):
                self.link(value, socket)
            self.known[key] = node.outputs[0]
        return self.known[key]

    def add(self, a, b):
        return b if a == 0 else a if b == 0 else self.math('ADD', a, b)

    def sub(self, a, b):
        return a if b == 0 else self.math('SUBTRACT', a, b)

    def mul(self, a, b):
        if 0 in (a, b):
            return 0.0
        return b if a == 1 else a if b == 1 else self.math('MULTIPLY', a, b)

    def div(self, a, b):
        return a if b == 1 else self.math('DIVIDE', a, b)

    def at_least(self, value, edge):
        """1 where value >= edge, else 0."""
        return self.sub(1.0, self.math('LESS_THAN', value, edge))

    def equal(self, a, b):
        return self.math('LESS_THAN', self.math('ABSOLUTE', self.sub(a, b)), 1e-4)

    def mix(self, a, b, amount):
        if a is b or (isinstance(a, float) and a == b) or amount == 0:
            return a
        return b if amount == 1 else self.add(a, self.mul(self.sub(b, a), amount))

    def smooth(self, low, high, x):
        t = self.math('DIVIDE', self.sub(x, low), self.sub(high, low), clamp=True)
        return self.mul(self.mul(t, t), self.sub(3.0, self.mul(2.0, t)))

    def bits(self, value):
        return [self.math('FLOORED_MODULO', self.math('FLOOR', self.div(value, float(2 ** k))), 2.0) for k in range(INTEGER_BITS)]


def fold_divide(a, b):
    return a / b if b else 0.0       # like Blender's own divide node


FOLD = {
    'ADD': lambda a, b: a + b, 'SUBTRACT': lambda a, b: a - b, 'MULTIPLY': lambda a, b: a * b, 'DIVIDE': fold_divide,
    'LESS_THAN': lambda a, b: float(a < b), 'GREATER_THAN': lambda a, b: float(a > b), 'ABSOLUTE': abs, 'FLOOR': lambda a: float(math.floor(a)),
    'FRACT': lambda a: a - math.floor(a), 'FLOORED_MODULO': lambda a, b: a - b * math.floor(fold_divide(a, b)), 'MINIMUM': min, 'MAXIMUM': max,
    'SINE': math.sin, 'COSINE': math.cos, 'SQRT': lambda a: math.sqrt(max(a, 0.0)), 'POWER': lambda a, b: a ** b,
    'EXPONENT': math.exp, 'LOGARITHM': math.log, 'ARCTAN2': math.atan2, 'CEIL': lambda a: float(math.ceil(a)),
    'TANGENT': math.tan, 'SIGN': lambda a: float((a > 0) - (a < 0)), 'ROUND': lambda a: float(math.floor(a + 0.5)),
    'ARCCOSINE': math.acos, 'ARCSINE': math.asin,
}
ONE_BY_ONE = {'floor': 'FLOOR', 'fract': 'FRACT', 'abs': 'ABSOLUTE', 'sin': 'SINE', 'cos': 'COSINE', 'sqrt': 'SQRT', 'ceil': 'CEIL',
              'sign': 'SIGN', 'exp': 'EXPONENT', 'tan': 'TANGENT', 'acos': 'ARCCOSINE', 'asin': 'ARCSINE', 'round': 'ROUND'}
TWO_BY_TWO = {'min': 'MINIMUM', 'max': 'MAXIMUM', 'pow': 'POWER', 'mod': 'FLOORED_MODULO'}


class Library:
    """The shared GLSL functions, and the node groups made of them so far. `outside` gives values from the scene:
    name -> function(graph) that returns a Value. `native` gives functions that Blender has a node for:
    name -> function(graph, values) that returns a Value."""
    def __init__(self, source, outside, native, prefix='Comic · '):
        self.functions = read_functions(source)
        self.outside = outside
        self.native = native
        self.prefix = prefix
        self.groups = {}

    def group(self, name):
        if name not in self.groups:
            kind, arguments, body = self.functions[name]
            tree = bpy.data.node_groups.new(self.prefix + name, 'ShaderNodeTree')
            graph = Graph(tree)
            names = {}
            sockets = []
            for type_, argument in arguments:
                parts = 'xyzw'[:SIZES[type_]] if SIZES[type_] > 1 else ['']
                sockets.append([tree.interface.new_socket(f'{argument} {part}'.strip(), in_out='INPUT', socket_type='NodeSocketFloat').identifier for part in parts])
            outputs = [tree.interface.new_socket(f'Result {part}'.strip(), in_out='OUTPUT', socket_type='NodeSocketFloat').identifier
                       for part in ('xyzw'[:SIZES[kind]] if SIZES[kind] > 1 else [''])]
            start = graph.node('NodeGroupInput')
            by_name = {socket.identifier: socket for socket in start.outputs}
            for (_type, argument), ids in zip(arguments, sockets):
                names[argument] = Value(by_name[i] for i in ids)
            result = Writer(self, graph, names).run(body)
            end = graph.node('NodeGroupOutput')
            for part, identifier in zip(result.parts, outputs):
                graph.link(part, next(s for s in end.inputs if s.identifier == identifier))
            self.groups[name] = tree
        return self.groups[name]


class Writer:
    """Turns the statements of one function into nodes."""
    def __init__(self, library, graph, names):
        self.library = library
        self.g = graph
        self.names = names

    def run(self, source):
        """Returns the value of the `return` at the end, or None."""
        return self.statements(Parser(source).statements())

    def statements(self, body):
        for i, item in enumerate(body):
            kind = item[0]
            if kind == 'return':
                return self.value(item[1])
            if kind == 'block':
                self.statements(item[1])
            elif kind == 'declare':
                for name, value in item[2]:
                    size = SIZES[item[1]]
                    given = self.value(value) if value else Value([0.0] * size)
                    self.names[name] = Value(self.widen(given, size).parts, item[1].startswith('i'))
            elif kind == 'assign':
                self.assign(item[1], self.value(item[2]))
            elif kind == 'if':
                early = self.branch(item, body[i + 1:])
                if early is not None:
                    return early
            elif kind == 'for':
                self.loop(item)
            else:
                raise Unsupported(f'{kind} in this place')
        return None

    def branch(self, item, rest):
        _, test, then, other = item
        amount = self.value(test).parts[0]
        if isinstance(amount, float):
            return self.statements(then if amount else other)
        before = dict(self.names)
        early = self.statements(then)
        if early is not None:         # `if (...) return a; ... return b;`
            self.names = before
            late = self.statements([*other, *rest])
            if late is None:
                raise Unsupported('a return on one side only')
            return self.blend(late, early, amount)
        after = self.names
        self.names = before
        if self.statements(other) is not None:
            raise Unsupported('a return on one side only')
        self.names = {name: self.blend(value, after[name], amount) for name, value in self.names.items() if name in after}
        return None

    def blend(self, a, b, amount):
        if a is b:
            return a
        return Value([self.g.mix(x, y, amount) for x, y in zip(a.parts, b.parts)], a.whole)

    def loop(self, item):
        _, start, test, step, body = item
        body = without_continue(body)
        self.statements([start])
        for _ in range(64):
            go_on = self.value(test).parts[0]
            if not isinstance(go_on, float):
                raise Unsupported('a loop whose length is not fixed')
            if not go_on:
                return
            if self.statements(body) is not None:
                raise Unsupported('a return inside a loop')
            self.statements([step])
        raise Unsupported('a loop with more than 64 rounds')

    def assign(self, target, value):
        if target[0] == 'name':
            old = self.names.get(target[1])
            if old is None:
                raise Unsupported(f'unknown name {target[1]}')
            self.names[target[1]] = Value(self.widen(value, len(old)).parts, old.whole)
            return
        if target[0] not in ('field', 'index') or target[1][0] != 'name':
            raise Unsupported('assignment to this place')
        old = self.names[target[1][1]]
        places = [SWIZZLE[c] for c in target[2]] if target[0] == 'field' else [int(self.constant(target[2]))]
        parts = list(old.parts)
        for place, part in zip(places, self.widen(value, len(places)).parts):
            parts[place] = part
        self.names[target[1][1]] = Value(parts, old.whole)

    def constant(self, item):
        value = self.value(item).parts[0]
        if not isinstance(value, float):
            raise Unsupported('a changing index')
        return value

    @staticmethod
    def widen(value, size):
        if len(value) == size:
            return value
        if len(value) != 1:
            raise Unsupported(f'{len(value)} numbers where {size} are wanted')
        return Value(value.parts * size, value.whole)

    def value(self, item):
        kind = item[0]
        if kind == 'number':
            return Value([item[1]])
        if kind == 'int':
            return Value([float(item[1])], True)
        if kind == 'name':
            return self.lookup(item[1])
        if kind == 'field':
            if item[1] == ('name', 'm'):
                return self.lookup(f'm.{item[2]}')
            value = self.value(item[1])
            if any(c not in SWIZZLE for c in item[2]):
                raise Unsupported(f'unknown part .{item[2]}')
            return Value([value.parts[SWIZZLE[c]] for c in item[2]], value.whole)
        if kind == 'index':
            return Value([self.value(item[1]).parts[int(self.constant(item[2]))]])
        if kind == 'choose':
            amount = self.value(item[1]).parts[0]
            yes, no = self.value(item[2]), self.value(item[3])
            size = max(len(yes), len(no))
            return self.blend(self.widen(no, size), self.widen(yes, size), amount)
        if kind == 'op':
            return self.operate(item[1], self.value(item[2]), self.value(item[3]))
        return self.call(item[1], [self.value(argument) for argument in item[2]])

    def lookup(self, name):
        if name not in self.names:
            if name not in self.library.outside:
                raise Unsupported(f'{name} is not known in Blender')
            self.names[name] = self.library.outside[name](self.g)
        return self.names[name]

    def operate(self, sign, a, b):
        g = self.g
        whole = a.whole and b.whole
        size = max(len(a), len(b))
        a, b = self.widen(a, size), self.widen(b, size)
        each = lambda f: Value([f(x, y) for x, y in zip(a.parts, b.parts)], whole)
        plain = {'+': g.add, '-': g.sub, '*': g.mul, '%': lambda x, y: g.math('FLOORED_MODULO', x, y),
                 '/': (lambda x, y: g.math('FLOOR', g.div(x, y))) if whole else g.div,
                 '<': lambda x, y: g.math('LESS_THAN', x, y), '>': lambda x, y: g.math('GREATER_THAN', x, y),
                 '<=': lambda x, y: g.sub(1.0, g.math('GREATER_THAN', x, y)), '>=': g.at_least,
                 '&&': g.mul, '||': lambda x, y: g.math('MAXIMUM', x, y),
                 '<<': lambda x, y: g.mul(x, g.math('POWER', 2.0, y)), '>>': lambda x, y: g.math('FLOOR', g.div(x, g.math('POWER', 2.0, y)))}
        if sign in plain:
            return each(plain[sign])
        if sign in ('==', '!='):
            same = 1.0
            for x, y in zip(a.parts, b.parts):
                same = g.mul(same, g.equal(x, y))
            return Value([same if sign == '==' else g.sub(1.0, same)])
        join = {'&': lambda x, y: g.math('MINIMUM', x, y), '|': lambda x, y: g.math('MAXIMUM', x, y), '^': lambda x, y: g.math('ABSOLUTE', g.sub(x, y))}[sign]

        def by_bits(x, y):
            total = 0.0
            for k, (p, q) in enumerate(zip(g.bits(x), g.bits(y))):
                total = g.add(total, g.mul(join(p, q), float(2 ** k)))
            return total
        return each(by_bits)

    def call(self, name, given):
        g = self.g
        size = max((len(v) for v in given), default=1)
        wide = lambda: [self.widen(v, size).parts for v in given]
        if name in SIZES:
            parts = [part for value in given for part in value.parts]
            if name.startswith(('int', 'ivec')):
                parts = [part if value.whole else g.math('FLOOR', part) for value in given for part in value.parts]
            return Value((parts * SIZES[name] if len(parts) == 1 else parts)[:SIZES[name]], name.startswith('i'))
        if name in ONE_BY_ONE:
            return Value([g.math(ONE_BY_ONE[name], part) for part in given[0].parts])
        if name in TWO_BY_TWO:
            return Value([g.math(TWO_BY_TWO[name], a, b) for a, b in zip(*wide())])
        if name == 'mix':
            return Value([g.mix(a, b, amount) for a, b, amount in zip(*wide())])
        if name == 'clamp':
            return Value([g.math('MINIMUM', g.math('MAXIMUM', x, low), high) for x, low, high in zip(*wide())])
        if name == 'step':
            return Value([g.at_least(x, edge) for edge, x in zip(*wide())])
        if name == 'smoothstep':
            return Value([g.smooth(low, high, x) for low, high, x in zip(*wide())])
        if name == 'atan':
            return Value([g.math('ARCTAN2', given[0].parts[0], given[1].parts[0] if len(given) > 1 else 1.0)])
        if name == 'exp2':
            return Value([g.math('POWER', 2.0, part) for part in given[0].parts])
        if name in ('log', 'log2'):
            return Value([g.math('LOGARITHM', part, math.e if name == 'log' else 2.0) for part in given[0].parts])
        if name == 'dot':
            return Value([self.dot(*given)])
        if name == 'length':
            return Value([g.math('SQRT', self.dot(given[0], given[0]))])
        if name == 'distance':
            return self.call('length', [self.operate('-', *given)])
        if name == 'normalize':
            return self.operate('/', given[0], self.call('length', given))
        if name in self.library.native:
            return self.library.native[name](g, given)
        if name not in self.library.functions:
            raise Unsupported(f'{name}() needs the finished picture around the spot')
        return self.call_own(name, given)

    def dot(self, a, b):
        total = 0.0
        for x, y in zip(a.parts, b.parts):
            total = self.g.add(total, self.g.mul(x, y))
        return total

    def call_own(self, name, given):
        kind, arguments, body = self.library.functions[name]
        given = [self.widen(value, SIZES[type_]) for value, (type_, _name) in zip(given, arguments)]
        statements = Parser(body).statements()
        if len(statements) == 1:         # short: written out in place
            inner = Writer(self.library, self.g, {argument: value for value, (_type, argument) in zip(given, arguments)})
            return inner.statements(statements)
        key = (name, *(part if isinstance(part, float) else (part.node.name, part.identifier) for value in given for part in value.parts))
        if key not in self.g.known:
            node = self.g.node('ShaderNodeGroup', node_tree=self.library.group(name))
            for part, socket in zip([part for value in given for part in value.parts], node.inputs):
                self.g.link(part, socket)
            self.g.known[key] = list(node.outputs)
        return Value(self.g.known[key][:SIZES[kind]])
