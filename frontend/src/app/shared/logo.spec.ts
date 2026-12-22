import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { INSTANCE } from '../core/instance';
import { Logo } from './logo';

@Component({ imports: [Logo], template: `<svg appLogo></svg>` })
class Host {}

async function render(): Promise<SVGElement> {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return fixture.nativeElement.querySelector('svg');
}

describe('Logo', () => {
  it('is the shield with a crown on KD 1035', async () => {
    const logo = await render();
    expect(logo.querySelectorAll('path').length).toBe(3);
    expect(logo.querySelector('text')).toBeNull();
    expect(logo.classList).not.toContain('logo--number');
  });

  it("has the kingdom's number on another website", async () => {
    const instance = INSTANCE as { mark: string; kd: string };
    Object.assign(instance, { mark: 'number', kd: '2492' });
    try {
      const logo = await render();
      expect(logo.querySelector('text')?.textContent).toBe('2492');
      expect(logo.classList).toContain('logo--number');
    } finally {
      Object.assign(instance, { mark: 'crown', kd: '1035' });
    }
  });
});
