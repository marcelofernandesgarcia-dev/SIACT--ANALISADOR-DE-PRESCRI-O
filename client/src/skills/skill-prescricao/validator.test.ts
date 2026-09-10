import { describe, it, expect } from 'vitest';
import { validatePrescription } from './validator';
import { ProcessData, ProcessEvent, EventType } from '../../_legacy-siact/types';

function makeEvent(id: string, date: string): ProcessEvent {
  return {
    id,
    date,
    type: EventType.OUTRO_MARCO,
    description: `Evento ${id}`,
    isInterruptive: true,
  };
}

function makeProcessData(events: ProcessEvent[]): ProcessData {
  return {
    processNumber: 'TCE-2024-00123',
    debtValue: 500000,
    dateOfFact: '2015-01-01',
    events,
  };
}

describe('validatePrescription — prescrição intercorrente', () => {
  it('identifica hiato > 3 anos entre eventos INTERMEDIÁRIOS da timeline, não só o último', () => {
    // Hiato real: entre evento A (2016) e evento B (2020) há 4 anos --
    // mas o evento mais recente (2024) está a menos de 3 anos de hoje.
    // A versão anterior (só checava o último evento) não detectava isso.
    const data = makeProcessData([
      makeEvent('A', '2016-01-01'),
      makeEvent('B', '2020-06-01'),
      makeEvent('C', '2024-01-01'),
    ]);

    const result = validatePrescription(data);

    expect(result.isPrescribedIntercurrent).toBe(true);
    expect(result.intercurrentReferenceDate?.toISOString().slice(0, 10)).toBe('2016-01-01');
  });

  it('não marca prescrição intercorrente quando nenhum hiato entre eventos excede 3 anos e o último evento é recente', () => {
    const today = new Date();
    const isoMinusYears = (years: number) => {
      const d = new Date(today);
      d.setFullYear(d.getFullYear() - years);
      return d.toISOString().slice(0, 10);
    };

    const data = makeProcessData([
      makeEvent('A', isoMinusYears(2)),
      makeEvent('B', isoMinusYears(1)),
      makeEvent('C', today.toISOString().slice(0, 10)),
    ]);

    const result = validatePrescription(data);

    expect(result.isPrescribedIntercurrent).toBe(false);
  });

  it('cai de volta na checagem do último evento até hoje quando não há hiato interno', () => {
    const data = makeProcessData([
      makeEvent('A', '2016-01-01'),
      makeEvent('B', '2017-01-01'),
      makeEvent('C', '2018-01-01'),
    ]);

    const result = validatePrescription(data);

    // Nenhum hiato interno > 3 anos, mas de 2018 até hoje já passou muito
    // mais que 3 anos -- deve prescrever pelo hiato desde o último evento.
    expect(result.isPrescribedIntercurrent).toBe(true);
    expect(result.intercurrentReferenceDate?.toISOString().slice(0, 10)).toBe('2018-01-01');
  });
});
