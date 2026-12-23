/** What a control of the interface did. */
export type Press = 'Move' | 'Confirm' | 'Back' | 'Locked' | 'Tab' | 'Adjust' | 'Open'
/** What the interface knows about the control that was used. */
export interface Hint { screen?: string; key?: string; over?: boolean; danger?: boolean; dir?: number } // prettier-ignore
