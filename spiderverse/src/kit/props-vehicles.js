// City kit: everything on wheels. Each is built in a file of its own.
import { bicycle } from './props-bicycle.js';
import { cityBus } from './props-bus.js';
import { scooter } from './props-scooter.js';
import { subwayCar } from './props-subway.js';
import { taxi } from './props-taxi.js';
import { deliveryVan } from './props-van.js';

export const VEHICLES = {
  taxi, 'subway-car': subwayCar, 'delivery-van': deliveryVan, 'city-bus': cityBus, scooter, bicycle,
};
