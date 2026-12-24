import { fraud } from './fraud.ts'
import { gluttony } from './gluttony.ts'
import { greed } from './greed.ts'
import { heresy } from './heresy.ts'
import { limbo } from './limbo.ts'
import { lust } from './lust.ts'
import { treachery } from './treachery.ts'
import type { Stage } from './types.ts'
import { violence } from './violence.ts'
import { wrath } from './wrath.ts'

/** Every authored stage of the shaft, from the first bell to the last lake. */
export const stages: Stage[] = [...limbo, ...lust, ...gluttony, ...greed, ...wrath, ...heresy, ...violence, ...fraud, ...treachery] // prettier-ignore
