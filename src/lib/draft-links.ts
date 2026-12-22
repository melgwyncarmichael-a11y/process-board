/** Addresses within a draft. Choosing a step or a view is a link, so it works before any browser code. */
export function draftLinks(processId: string, list: boolean) {
  const href = (asList: boolean, step?: string) => {
    const query = [asList && 'view=list', step && `step=${encodeURIComponent(step)}`].filter(Boolean).join('&');
    return `/p/${processId}/draft${query && `?${query}`}`;
  };
  return {
    view: href,
    step: (id: string) => `${href(list, id)}#step`,
    back: (id: string) => `${href(list)}#${placeId(id)}`,
  };
}
export type DraftLinks = ReturnType<typeof draftLinks>;

/** The id of a step's card, or its line in the list. */
export const placeId = (stepId: string) => `at-${stepId}`;
