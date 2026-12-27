# Design notes

- The city stays darker and less detailed than the figure. When walls had dots and highlights everywhere, the figure got lost.
- Windows and signs fade to a flat colour when they get small on the page. Otherwise they turn into grey noise.
- Original characters on purpose. Keep away from webs, spider emblems, red-and-blue or red-and-black suits, and the word "thwip".
- Dots belong where light turns, strokes in the shade, and full light stays clean. On flat walls dots come in patches; all over, they were wallpaper.
- The open sky is three or four flat shapes. Strokes in the sky fought with the figure.
- Walls and roads have no shine. With it, a flat wall broke up into white flakes.
- Coloured lamps act in the shade only. In full light they turned yellow into mud.
- The user judges by eye and against film stills, not by scores.
- The painted base is a layer of its own under the print. The user asked for an Arcane-style shader as the base.
- Echoes go behind the body and over the city. In front, they hid the figure.
- People get calmer light than the city: soft turns, little brush raggedness, and shade that keeps the colour of the cloth. With the city's treatment they broke up into patches. In the film stills, people are large smooth volumes with fine marks on top.
- Faces have a small light of their own that follows the camera, because leaps often put them in the shade.
- Figures ignore shadows from their own arms (`uOwnShadow`), and carry fewer marks when they are small on the page: striped and dotted, a small body reads as camouflage.
- Heads are marked in the drawing data (`head`), so that they get a simpler drawing: no contour strokes or black pools from afar, finer dots up close, flat tones in an impact drawing. An expression must read at once.
- Dots on walls appear only where a shadow ends. A flat wall has one light all over, so dots there are noise that competes with the figure.
- The impact drawing is built from solid black masses, with no road texture and no far windows: a flash frame is read in a tenth of a second.
- Every thing says what it is made of, and each material is drawn its own way: hard bands on metal, slanted sky on glass, warm blood in skin, twill in cloth. One recipe for all made steel, brick and cloth look alike. The number travels with every pixel (`made`, see `src/shaders/layers-made.js`), so any world and any node graph can use it (`where: 'metal'`, or the Made Of node).
- A wall is stone but its windows are glass and a mural on it is paint. Stone grain over windows and murals looked like dirt on the page.
- Stone grain stays faint. Strong pits read as noise from every distance.
- Coloured lamps are added to the shade (`addLight`), never put in its place: replacing it turned every shadow blue.
- Shadows and long lines on walls: no ruled pen strokes on flat walls. They stay on people and things near them.
- Hair is a sculpted mass with single hairs grown along its locks. The mass alone looked like plastic. The ink line is nearly off inside hair, because outlining each strand turned grey and ginger hair black.
- The planes of a face turn softly. Hard edges looked like patches stuck on the cheeks.
- Night scenes keep the natural colour of things: nearly grey shade, a dark road, warm windows, and small strong neon. With purple shade and purple air everything became one colour.

## People come from a real body, not from sculpted formulas

Checked beside the film stills, the sculpted people looked like toys however much their paint improved: hands, faces and cloth had no believable shape for light to fall on. The five people are now built in Blender from a CC0 human base mesh (`tools3d/people/`). What the stills asked for, in order of effect: a large head on narrow shoulders with long legs and big shoes; clothes that hang and fold because they were simulated, one size too big; hair as broad shaped locks; large eyes. The ink creature stays sculpted, as it has no body to imitate. The old sculpted versions remain in `src/cast.js` only as a fallback where no file was loaded.
