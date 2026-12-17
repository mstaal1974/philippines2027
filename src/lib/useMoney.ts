import { money, useHome, useRates } from './fx'
import type { Currency } from './ledger'

/**
 * Shows peso centavos in this phone's chosen currency (AUD or INR), using the
 * saved rate. With no rate yet, it shows pesos.
 */
export function useMoney() {
  const { rates } = useRates()
  const [home] = useHome()
  const per = rates?.perUnit[home]
  const show = (cents: number) => (per ? money(Math.abs(cents) / 100 / per, home) : money(Math.abs(cents) / 100, 'PHP'))
  const pesos = (cents: number) => money(Math.abs(cents) / 100, 'PHP')
  const rateFor = (c: Currency) => (c === 'PHP' ? 1 : rates?.perUnit[c] ?? null)
  return { show, pesos, rateFor, home, converted: Boolean(per) }
}
