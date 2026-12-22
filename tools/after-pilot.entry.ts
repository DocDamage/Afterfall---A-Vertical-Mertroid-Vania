import { geoFor } from '../src/sim/kit.ts'
import { pilot } from './after-pilot.ts'

/** Entry of the script that after-perf.ts puts into the page. */
export const make = () => pilot(geoFor)
