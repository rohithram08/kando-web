import type { Route } from '@playwright/test';

// Use repository fixtures only inside Playwright. Live builds always call kando-api.
export function courseFixture(route:Route) {
  const path=new URL(route.request().url()).pathname;
  const match=path.match(/^\/api\/mnemonics\/(?:device\/)?vocabulary\/(N[1-5])$/);
  if(match) return route.fulfill({path:'content/memory/'+match[1]+'.json',contentType:'application/json'});
  if(path==='/api/mnemonics/art') return route.fulfill({path:'content/memory/art.json',contentType:'application/json'});
  if(path==='/api/mnemonics/kanji/N5') return route.fulfill({path:'tests/e2e/n5-kanji.json',contentType:'application/json'});
  return route.fulfill({status:404,json:{}});
}
