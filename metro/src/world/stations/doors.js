// Where the doors of a standing train are. Platform gates, floor marks and queues all go by these numbers.
// The rake decides: its doors sit closer together than a quarter of a car, so the gap across a coupling is wider.
import { doorSpots } from '../rake/layout.js';

/**
 * Middles of the doors of one car, measured from the middle of the car.
 * @param {number} carL length of the car over its couplers, m
 * @param {number} n doors on a side
 * @returns {number[]}
 */
export const doorOffsets = (carL, n) => doorSpots({ carL, doors: n });

/**
 * Middles of all doors of a train that stands centred on its stop, in metres along the platform from its middle.
 * @param {number} cars, @param {number} carL, @param {number} n doors on a side of a car
 * @returns {number[]}
 */
export const doorPlaces = (cars, carL, n) =>
  Array.from({ length: cars }, (_, c) => (c - (cars - 1) / 2) * carL).flatMap((mid) => doorOffsets(carL, n).map((o) => mid + o));
