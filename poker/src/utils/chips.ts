export interface ChipDenomination {
  value: number
  count: number
  colorKey: 'blue' | 'green' | 'black' | 'purple' | 'yellow' | 'pink'
  labelCs: string
  tailwindBg: string
  tailwindRing: string
}

export const BASE_CHIPS: ChipDenomination[] = [
  { value: 10, count: 5, colorKey: 'blue', labelCs: 'Modrá', tailwindBg: 'bg-blue-600', tailwindRing: 'ring-blue-400' },
  { value: 25, count: 10, colorKey: 'green', labelCs: 'Zelená', tailwindBg: 'bg-green-600', tailwindRing: 'ring-green-400' },
  { value: 100, count: 15, colorKey: 'black', labelCs: 'Černá', tailwindBg: 'bg-gray-900', tailwindRing: 'ring-gray-500' },
  { value: 500, count: 5, colorKey: 'purple', labelCs: 'Fialová', tailwindBg: 'bg-purple-600', tailwindRing: 'ring-purple-400' },
  { value: 1000, count: 1, colorKey: 'yellow', labelCs: 'Žlutá', tailwindBg: 'bg-yellow-500', tailwindRing: 'ring-yellow-300' },
]

export const DOUBLE_CHIP: ChipDenomination = {
  value: 5000,
  count: 1,
  colorKey: 'pink',
  labelCs: 'Růžová',
  tailwindBg: 'bg-pink-500',
  tailwindRing: 'ring-pink-300',
}

export const STARTING_STACK_NORMAL = 5300
export const STARTING_STACK_DOUBLE = 10300

export function getStartingStack(isDouble: boolean): number {
  return isDouble ? STARTING_STACK_DOUBLE : STARTING_STACK_NORMAL
}

export function getChipsForDisplay(isDouble: boolean): ChipDenomination[] {
  return isDouble ? [...BASE_CHIPS, DOUBLE_CHIP] : BASE_CHIPS
}

export function calculateStackTotal(chips: ChipDenomination[]): number {
  return chips.reduce((sum, c) => sum + c.value * c.count, 0)
}
