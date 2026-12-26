/** Enum/id seçiminde 0 geçerli olabilir; Boolean(0) === false yüzünden wizard kilitlenmesin */
export function isPrefilterValueFilled(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return !Number.isNaN(value);
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

/** Id and text of a selector option; catalog lists use `id`/`name`, enum lists `value`/`label`. */
export const optionId = (option) => option?.id ?? option?.value;
export const optionLabel = (option) => option?.label || option?.name || String(optionId(option) ?? '');
