import { z } from 'zod';

import { renderApp, screen, userEvent } from '@/testing/test-utils';
import { groupDigits, money, parseMoney } from '@/utils/money';

import { Form, MoneyInput } from '..';

const sources = import.meta.glob<string>('/src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

test('a price has the same value with and without dots', () => {
  for (const [text, shown, value] of [
    ['25500', '25.500', 25500],
    ['25.500', '25.500', 25500],
    ['1250000', '1.250.000', 1250000],
    ['25.500,00', '25.500', 25500],
    ['Rp 7.000', '7.000', 7000],
    ['-5', '5', 5],
    ['007', '7', 7],
    ['', '', 0],
  ] as const) {
    expect(groupDigits(text)).toBe(shown);
    expect(parseMoney(text)).toBe(value);
  }
  expect(money().safeParse('').success).toBe(false);
  expect(money().safeParse('0').success).toBe(false);
});

const openField = async (onSubmit: (v: { price: number }) => void) => {
  await renderApp(
    <Form
      schema={z.object({ price: money() })}
      options={{ defaultValues: { price: 40000 } }}
      onSubmit={onSubmit}
    >
      {({ register, formState }) => (
        <>
          <MoneyInput
            label="Price"
            registration={register('price')}
            error={formState.errors.price}
          />
          <button type="submit">Save</button>
        </>
      )}
    </Form>,
    { user: null },
  );
  return screen.getByLabelText<HTMLInputElement>('Price');
};

test('a seller types a price in the Indonesian way, and the form sends the number', async () => {
  const onSubmit = vi.fn();
  const field = await openField(onSubmit);
  expect(field).toHaveValue('40.000');
  await userEvent.clear(field);
  await userEvent.type(field, '25.500');
  expect(field).toHaveValue('25.500');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit.mock.calls[0][0]).toEqual({ price: 25500 });
});

test('the cursor stays at its place when the dots move', async () => {
  const field = await openField(vi.fn());
  await userEvent.type(field, '9', {
    initialSelectionStart: 1,
    initialSelectionEnd: 1,
  });
  expect(field).toHaveValue('490.000');
  expect(field.selectionStart).toBe(2);
});

test('no field for rupiah is a number field, because a browser refuses "25.500" there', () => {
  const wrong = Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(/<(?:Input|input)\b[^]*?\/>/g)]
      .map(([tag]) => tag)
      .filter(
        (tag) =>
          /type="number"/.test(tag) &&
          /(label|id)="[^"]*(price|amount|spend|discount|rp)\b/i.test(tag) &&
          !/percent/i.test(tag),
      )
      .map(() => file),
  );
  expect(Object.keys(sources).length).toBeGreaterThan(50);
  expect(wrong).toEqual([]);
});
