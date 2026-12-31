import { expect, it } from 'vitest';
import { dagenInMaand, plus, plusMaand, vandaag, verschil, weekdag } from '../src/datum.js';

it('rekent goed over zomertijd, schrikkeldag en jaarwisseling', () => {
  expect(plus('2020-03-28', 2)).toBe('2020-03-30');
  expect(plus('2020-02-28', 1)).toBe('2020-02-29');
  expect(plus('2020-12-31', 1)).toBe('2021-01-01');
  expect(verschil('2020-03-01', '2020-04-01')).toBe(31);
  expect(verschil('2020-10-20', '2020-10-30')).toBe(10);
});

it('kent maanden en weekdagen', () => {
  expect(plusMaand('2020-01', -1)).toBe('2019-12');
  expect(dagenInMaand('2020-02')).toBe(29);
  expect(weekdag('2020-06-01')).toBe(0);
  expect(weekdag('2020-06-07')).toBe(6);
});

it('neemt de dag van de telefoon, niet die van Londen', () => {
  expect(vandaag(new Date(2020, 0, 5, 0, 15))).toBe('2020-01-05');
});
