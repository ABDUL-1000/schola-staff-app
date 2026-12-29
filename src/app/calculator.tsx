import { Screen } from '@/core/ui'
import { ScientificCalculator } from '@/features/calculator/calculator'

/** A scientific calculator that works with no internet. */
export default function CalculatorScreen() {
  return (
    <Screen edges={['bottom']}>
      <ScientificCalculator showHistory />
    </Screen>
  )
}
