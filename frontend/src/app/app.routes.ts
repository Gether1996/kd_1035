import { Routes } from '@angular/router';
import { PREFIXED_LANGS, langReady } from './core/i18n/i18n';
import { movedPage } from './core/moved';
import { About } from './pages/about/about';
import { leaveEvaluation } from './pages/evaluation/leave-guard';
import { Home } from './pages/home/home';
import { leaveUnsaved } from './core/unsaved';
import { finderMoved } from './pages/finder/moved';
import { leaveAccount } from './pages/account/leave-guard';
import { leaveKvk } from './pages/kvk/leave-guard';
import { NotFound } from './pages/not-found/not-found';
import { Privacy } from './pages/privacy/privacy';
import { Terms } from './pages/terms/terms';

// The same pages in every language: the default one at the root, the others under their prefix – /cz on KD 1035 (I18n).
const pages = (): Routes => [
  { path: '', component: Home },
  { path: 'about', component: About },
  // pages with a lot of code of their own are loaded on demand: the initial bundle stays within its 600 kB budget
  // (angular.json); they are prerendered all the same
  {
    path: 'calendar',
    loadComponent: () => import('./pages/calendar/calendar').then((m) => m.Calendar),
    canDeactivate: [leaveUnsaved],
  },
  { path: 'terms', component: Terms },
  { path: 'privacy', component: Privacy },
  {
    path: 'account',
    loadComponent: () => import('./pages/account/account').then((m) => m.Account),
    canDeactivate: [leaveAccount],
  },
  {
    path: 'reminders',
    loadComponent: () => import('./pages/reminders/reminders-page').then((m) => m.RemindersPage),
  },
  {
    path: 'marches',
    loadComponent: () => import('./pages/players-marches/players-marches').then((m) => m.PlayersMarches),
    canDeactivate: [leaveUnsaved],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  {
    path: 'kvk',
    loadComponent: () => import('./pages/kvk/kvk-page').then((m) => m.KvkPage),
    // a half-filled sign-up is not dropped by a click elsewhere (3. 11. 2026)
    canDeactivate: [leaveKvk],
  },
  // the superadmin's list of players (Gether 20. 10. 2026: its own page, before a section of /account)
  // the anonymous forum (Gether 25. 10. 2026): in the account menu, the link works for everyone
  { path: 'forum', loadComponent: () => import('./pages/forum/forum-page').then((m) => m.ForumPage) },
  // the Hall of Fame – approved players (Gether 28. 10. 2026)
  {
    path: 'hall-of-fame',
    loadComponent: () => import('./pages/hall/hall-page').then((m) => m.HallPage),
    canDeactivate: [leaveUnsaved],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  { path: 'players', loadComponent: () => import('./pages/players/players-page').then((m) => m.PlayersPage) },
  // the superadmin picks the look of the website (Gether 21. 12. 2026)
  { path: 'design', loadComponent: () => import('./pages/design/design-page').then((m) => m.DesignPage) },
  // yellow cards for rule violations – the superadmin and the players let in (Gether 18. 11. 2026)
  {
    path: 'violations',
    loadComponent: () => import('./pages/violations/violations-page').then((m) => m.ViolationsPage),
    canDeactivate: [leaveUnsaved],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  // the superadmin's KvK evaluation (Gether 13. 10. 2026)
  {
    path: 'evaluation',
    loadComponent: () => import('./pages/evaluation/evaluation-page').then((m) => m.EvaluationPage),
    // unsaved Premenné are not dropped by a click elsewhere (14. 10. 2026)
    canDeactivate: [leaveEvaluation],
  },
  { path: 'glossary', loadComponent: () => import('./pages/glossary/glossary').then((m) => m.Glossary) },
  // the tools (Gether 23. 12. 2026): the list, each tool has its own page under it
  { path: 'tools', loadComponent: () => import('./pages/tools/tools-page').then((m) => m.ToolsPage) },
  { path: 'tools/skins', loadComponent: () => import('./pages/skins/skins-page').then((m) => m.SkinsPage) },
  { path: 'tools/gems', loadComponent: () => import('./pages/gems/gems-page').then((m) => m.GemsPage) },
  { path: 'tools/heads', loadComponent: () => import('./pages/heads/heads-page').then((m) => m.HeadsPage) },
  { path: 'tools/materials', loadComponent: () => import('./pages/materials/materials-page').then((m) => m.MaterialsPage) },
  { path: 'tools/armaments', loadComponent: () => import('./pages/armaments/armaments-page').then((m) => m.ArmamentsPage) },
  { path: 'tools/action-points', loadComponent: () => import('./pages/ap/ap-page').then((m) => m.ApPage) },
  { path: 'tools/healing', loadComponent: () => import('./pages/healing/healing-page').then((m) => m.HealingPage) },
  { path: 'tools/commander-level', loadComponent: () => import('./pages/level/level-page').then((m) => m.LevelPage) },
  // moved from the guides and /about, which keep a button (Gether 24. 12. 2026: "nech je to v rámci tools")
  { path: 'tools/crystal-tech', loadComponent: () => import('./pages/crystal-tech/crystal-page').then((m) => m.CrystalPage) },
  { path: 'tools/pair-finder', loadComponent: () => import('./pages/finder/finder-page').then((m) => m.FinderPage) },
  { path: 'tools/what-can-i-build', loadComponent: () => import('./pages/builder/builder-page').then((m) => m.BuilderPage) },
  { path: 'tools/migration', loadComponent: () => import('./pages/passports/passports-page').then((m) => m.PassportsPage) },
  // what is new on the website, linked from the version in the footer (Slim 30. 10. 2026)
  { path: 'news', loadComponent: () => import('./pages/changelog/changelog').then((m) => m.Changelog) },
  // guides too
  {
    path: 'guides',
    loadComponent: () => import('./pages/guides/guide-hub').then((m) => m.GuideHub),
    canActivate: [finderMoved],
  },
  { path: 'guides/:category', loadComponent: () => import('./pages/guides/guide-list').then((m) => m.GuideList) },
  {
    path: 'guides/:category/:slug',
    loadComponent: () => import('./pages/guides/guide-page').then((m) => m.GuidePage),
  },
];

// Unknown addresses keep their URL and show the 404 page; each wildcard must stay the last route of its level.
// A page in another language waits for that language's dictionary (langReady).
export const routes: Routes = [
  ...PREFIXED_LANGS.map(({ segment }) => ({
    path: segment,
    canActivateChild: [langReady],
    children: [...pages(), { path: '**', component: NotFound, canActivate: [movedPage] }],
  })),
  ...pages(),
  { path: '**', component: NotFound, canActivate: [movedPage] },
];
