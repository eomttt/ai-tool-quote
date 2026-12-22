import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { App } from '../router/App';
import { preferredLanguage } from '../common/utils/page-route';
import { createPageData, createPageMetadata } from './page-metadata';
import { createSiteConfig, siteConfigFromEnvironment } from './site-config';
import { renderRobots, renderSitemap } from './site-resources';

const config = createSiteConfig({ publicSiteUrl: 'https://tools.example.com' });

describe('Next.js page data and metadata', () => {
  it('renders catalog HTML with the same language as its metadata', () => {
    const korean = createPageData('/', 'ko-KR,en;q=0.8', config);
    const english = createPageData('/en/images', 'ko-KR', config);
    const koreanHtml = renderToString(<App page={korean} />);
    const englishHtml = renderToString(<App page={english} />);
    expect(koreanHtml).toContain('Runway');
    expect(koreanHtml).toContain('28개 도구');
    expect(englishHtml).toContain('25 tools');
    expect(englishHtml).toContain('Photoroom');
    expect(createPageMetadata(korean, config, true).title).toContain('쇼츠 제작부터 게시까지');
    expect(createPageMetadata(english, config, true).alternates).toEqual({
      canonical: 'https://tools.example.com/en/images',
      languages: {
        ko: 'https://tools.example.com/ko/images',
        en: 'https://tools.example.com/en/images',
        'x-default': 'https://tools.example.com/images',
      },
    });
  });

  it('isolates translations and respects browser language priority', () => {
    expect(preferredLanguage('ko;q=0.1,en;q=0.9')).toBe('en');
    expect(preferredLanguage('en;q=0,ko-KR;q=0.7')).toBe('ko');
    expect(preferredLanguage('fr,ja;q=0.5')).toBe('en');
    const page = createPageData('/ko', '', config);
    const first = renderToString(<App page={page} />);
    renderToString(<App page={createPageData('/en', '', config)} />);
    expect(renderToString(<App page={page} />)).toBe(first);
  });

  it('keeps information pages and excludes missing pages from search', () => {
    expect(renderToString(<App page={createPageData('/ko/about', '', config)} />)).toContain(
      '정보를 확인하는 방법',
    );
    expect(renderToString(<App page={createPageData('/ko/about', '', config)} />)).toContain(
      '이 사이트에는 광고를 게재하지 않습니다.',
    );
    expect(renderToString(<App page={createPageData('/en/privacy', '', config)} />)).toContain(
      'Searches and selections',
    );
    expect(renderToString(<App page={createPageData('/en/privacy', '', config)} />)).toContain(
      'We do not load advertising code.',
    );
    const missing = createPageData('/does-not-exist', '', config);
    expect(missing.kind).toBe('not-found');
    expect(createPageMetadata(missing, config, true).robots).toEqual({
      index: false,
      follow: false,
    });
    expect(createPageMetadata(missing, config, true).alternates).toBeUndefined();
    expect(
      createPageMetadata(createPageData('/ko', '', config), config, true).other,
    ).toBeUndefined();
  });

  it('uses the production domain and disables indexing in Vercel previews', () => {
    const environment: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'tools.vercel.app',
    };
    const production = siteConfigFromEnvironment(environment);
    expect(production.publicSiteUrl).toBe('https://tools.vercel.app');
    const preview = siteConfigFromEnvironment({
      ...environment,
      VERCEL_ENV: 'preview',
      PUBLIC_SITE_URL: 'https://tools.example.com',
    });
    expect(preview.publicSiteUrl).toBeUndefined();
    expect(renderRobots(preview, true)).toContain('Disallow: /');
    expect(renderSitemap(preview)).toBeUndefined();
    expect(renderSitemap(config)?.match(/<loc>/g)).toHaveLength(8);
    expect(renderSitemap(config)).toContain('https://tools.example.com/ko</loc>');
    expect(renderRobots(config, true)).toContain('Allow: /');
  });

  it('rejects malformed public settings', () => {
    expect(() => createSiteConfig({ publicSiteUrl: 'https://tools.example.com/path' })).toThrow();
    expect(() => createSiteConfig({ publicSiteUrl: 'http://tools.example.com' })).toThrow();
    expect(() => createSiteConfig({ contactEmail: 'not-an-email' })).toThrow();
  });
});
