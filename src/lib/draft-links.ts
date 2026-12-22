/** Addresses within a draft. Choosing a step or a view is a link, so it works before any browser code. */
export function draftLinks(processId: string, list: boolean) {
  const href = (asList: boolean, step?: string) => {
    const query = [asList && 'view=list', step && `step=${encodeURIComponent(step)}`].filter(Boolean).join('&');
    return `/p/${processId}/draft${query && `?${query}`}`;
  };
  return {
    view: href,
    step: (id: string) => `${href(list, id)}#step`,
    /** One question, with the chosen step still open. mode: also open its answer box, or the list of people to ask. */
    question: (id: string, step?: string, mode?: 'ask' | 'answer') => {
      const at = href(list, step);
      return `${at}${mode ? `${at.includes('?') ? '&' : '?'}${mode}=${encodeURIComponent(id)}` : ''}#q-${id}`;
    },
    /** This draft beside an earlier one. */
    compare: (earlier: number, asList = list) => {
      const at = href(asList);
      return `${at}${at.includes('?') ? '&' : '?'}compare=${earlier}`;
    },
    back: (id: string) => `${href(list)}#${placeId(id)}`,
  };
}
export type DraftLinks = ReturnType<typeof draftLinks>;

/** The id of a step's card, or its line in the list. */
export const placeId = (stepId: string) => `at-${stepId}`;
