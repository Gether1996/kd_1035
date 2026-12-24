import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { I18n, parseUrl } from '../../core/i18n/i18n';

/** /navody?commander=attila – links shared before the finder moved to the tools (24. 12. 2026) open it there */
export const finderMoved: CanActivateFn = (route, state) => {
  const commander = route.queryParamMap.get('commander');
  if (!commander) return true;
  const page = inject(I18n).path('finder', parseUrl(state.url).lang);
  return new RedirectCommand(inject(Router).createUrlTree([page], { queryParams: { commander } }), { replaceUrl: true });
};
