import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../../app/src/App';
import { brand } from '../../app/src/config/brand';
import { createDeviceStore } from '../../app/src/storage/device';

describe('app', () => {
  it('opens on the welcome screen, and says so when progress cannot be saved', () => {
    const store = createDeviceStore(null);
    const markup = renderToStaticMarkup(createElement(App, { store, initial: store.load() }));

    expect(markup).toContain(brand.productName);
    expect(markup).toContain('Get real help');
    expect(markup).toContain('cannot be saved');
  });
});
