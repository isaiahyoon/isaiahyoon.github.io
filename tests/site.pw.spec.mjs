import { test as baseTest, expect } from '@playwright/test';
import { once } from 'node:events';
import { createDevServer } from '../tools/dev-server.mjs';

const test = baseTest.extend({
  base: async ({}, use) => {
    const server = createDevServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      await use(`http://127.0.0.1:${server.address().port}`);
    } finally {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
  }
});

for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile-small', width: 320, height: 812 }, { name: 'galaxy-s23', width: 360, height: 780 }, { name: 'mobile', width: 375, height: 812 }, { name: 'iphone-17', width: 402, height: 874 }, { name: 'mobile-wide', width: 400, height: 812 }]) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('portraits load and remain visible in both languages', async ({ page, base }) => {
      for (const route of ['/', '/contact']) {
        for (const language of ['', '?lang=ko']) {
          await page.goto(`${base}${route}${language}`);
          const portraitName = language ? '윤이사야' : 'Isaiah Yoon';
          const portrait = page.getByRole('img', { name: portraitName });
          await expect(portrait).toBeVisible();
          expect(await portrait.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
          const bounds = await portrait.boundingBox();
          expect(bounds.width).toBeGreaterThanOrEqual(130);
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
        }
      }
    });

    test('homepage, navigation, and shared layout', async ({ page, base }) => {
      await page.goto(base);
      await expect(page.getByRole('heading', { name: /a little more care/i })).toBeVisible();
      await expect(page.locator('.hero-intro')).toContainText('software engineer');
      await expect(page.locator('.hero-intro')).toContainText('websites');
      await expect(page.locator('.hero-note svg')).toHaveAttribute('aria-hidden', 'true');
      const heroServices = page.locator('.hero-copy').getByRole('link', { name: 'Explore website services' });
      await heroServices.click();
      await expect(page).toHaveURL(`${base}/services`);
      await page.goto(base);
      await expect(page.locator('.intro-section')).toContainText('design and engineering');
      await expect(page.locator('.project-card')).toHaveCount(0);
      await expect(page.locator('.invitation').getByRole('link', { name: 'Start a conversation' })).toHaveAttribute('href', '/contact');
      const heroBounds = await page.locator('.hero-section').evaluate(element => {
        const bounds = element.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right, viewport: document.documentElement.clientWidth };
      });
      expect(heroBounds.left).toBe(0);
      expect(heroBounds.right).toBe(heroBounds.viewport);
      await page.getByRole('link', { name: 'View my work' }).click();
      await expect(page).toHaveURL(`${base}/work`);
      await expect(page.getByRole('link', { name: 'Visit The Amazing Word' })).toHaveAttribute('href', 'https://theamazingword.org/about');
      const instagram = page.locator('.word-card').getByRole('link', { name: 'Instagram', exact: true });
      await expect(instagram).toHaveAttribute('href', 'https://instagram.com/theamazingwordapp');
      await expect(instagram).toHaveAttribute('target', '_blank');
      await expect(instagram).toHaveAttribute('rel', 'noopener noreferrer');
      const churchInstagram = page.locator('.church-card').getByRole('link', { name: 'Instagram', exact: true });
      await expect(churchInstagram).toHaveAttribute('href', 'https://instagram.com/immanuelchurchofamerica');
      await expect(churchInstagram).toHaveAttribute('target', '_blank');
      await expect(churchInstagram).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(page.getByRole('link', { name: 'Visit the church website' })).toHaveAttribute('href', 'https://immanuelchurchofamerica.org');
      await expect(page.getByRole('link', { name: 'Visit David’s Stones Golf Club' })).toHaveAttribute('href', 'https://davidsstonesgolfclub.com/');
      await expect(page.locator('.word-card .project-kicker')).toContainText('Creator & engineer');
      await expect(page.locator('.church-card .project-kicker')).toContainText('Web developer');
      await expect(page.locator('.stones-card .project-body > p:not(.project-kicker)')).toContainText('Korean-first website');
      await expect(page.getByRole('link', { name: 'Visit Human Rhythm Records' })).toHaveAttribute('href', 'https://humanrhythmrecords.com/');
      await expect(page.locator('.hrr-card').getByRole('link', { name: 'Instagram', exact: true })).toHaveAttribute('href', 'https://instagram.com/humanrhythmrecords');
      await expect(page.locator('.hrr-card .project-kicker')).toContainText('Independent record label');
      const concepts = page.locator('#concepts');
      await expect(concepts).toContainText('not client projects');
      await expect(concepts.locator('.project-card')).toHaveCount(2);
      await expect(concepts.locator('.project-kicker')).toHaveText([
        'Personal concept · Education', 'Personal concept · Café'
      ]);
      for (const [name, url] of [
        ['View Doan Math Academy concept', 'https://doan-math-academy-preview.pages.dev/'],
        ['View The Café concept', 'https://the-cafe-portfolio-preview.pages.dev/']
      ]) {
        const link = concepts.getByRole('link', { name });
        await expect(link).toHaveAttribute('href', url);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        if (viewport.name === 'desktop') {
          await page.context().route(url, route => route.fulfill({ contentType: 'text/html', body: name }));
          const [tab] = await Promise.all([page.waitForEvent('popup'), link.click()]);
          await expect(tab).toHaveURL(url);
          await tab.close();
          await page.context().unroute(url);
        }
      }
      for (const name of ['Visit The Amazing Word', 'Visit the church website', 'Visit David’s Stones Golf Club', 'Visit Human Rhythm Records']) {
        const link = page.getByRole('link', { name });
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }

      for (const route of ['/', '/work/', '/services/', '/resume/', '/contact/']) {
        await page.goto(`${base}${route}`);
        await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', 'width=device-width, initial-scale=1');
        await expect(page.locator('body')).not.toContainText(/\bneed(?:s|ed|ing)?\b/i);
        const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
        expect(dimensions.scroll, `${route} at ${viewport.width}px`).toBeLessThanOrEqual(dimensions.viewport);
        const navContact = page.locator('nav').getByRole('link', { name: 'Contact', exact: true });
        await expect(page.locator('nav a')).toHaveText(['Work', 'Services', 'Résumé', 'Contact']);
        expect(await page.locator('nav a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
          .toEqual(['/work', '/services', '/resume', '/contact']);
        await expect(navContact).toBeVisible();
        await expect(navContact).toHaveCSS('border-top-width', '0px');
        await expect(navContact).toHaveCSS('border-radius', '0px');
        await expect(navContact).toHaveCSS('padding-left', '0px');
        if (viewport.width <= 980) {
          await expect(page.locator('.brand small')).toBeHidden();
          const navLinks = await page.locator('nav a').evaluateAll(links => links.map(link => {
            const rect = link.getBoundingClientRect();
            return { left: rect.left, right: rect.right, top: rect.top, height: rect.height, scroll: link.scrollWidth, width: link.clientWidth };
          }));
          for (const [index, link] of navLinks.entries()) {
            expect(link.top).toBe(navLinks[0].top);
            expect(link.height).toBeGreaterThanOrEqual(44);
            expect(link.left).toBeGreaterThanOrEqual(0);
            expect(link.right).toBeLessThanOrEqual(viewport.width);
            expect(link.scroll).toBeLessThanOrEqual(link.width);
            if (index > 0) expect(navLinks[index - 1].right).toBeLessThanOrEqual(link.left);
          }
        }
        const footerEmail = page.locator('footer').getByRole('link', { name: 'isaiahyoon22@gmail.com' });
        expect(await page.locator('footer a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
          .toEqual(['/', 'mailto:isaiahyoon22@gmail.com', 'https://github.com/isaiahyoon', 'https://instagram.com/isaiahyoon']);
        await expect(footerEmail).toBeVisible();
        await expect(footerEmail).toHaveAttribute('href', 'mailto:isaiahyoon22@gmail.com');
        for (const name of ['GitHub', 'Instagram']) {
          const link = page.locator('footer').getByRole('link', { name, exact: true });
          await expect(link).toHaveAttribute('target', '_blank');
          await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        }
      }
    });

    test('link arrows are decorative SVGs in English and Korean', async ({ page, base }) => {
      for (const route of ['/', '/work/', '/services/', '/contact/']) {
        for (const language of ['', '?lang=ko']) {
          await page.goto(`${base}${route}${language}`);
          await expect(page.locator('body')).not.toContainText(/[↗↘]/);

          const arrowLinks = page.locator('a:has(svg.link-arrow)');
          const arrowCount = await arrowLinks.count();
          expect(arrowCount, `${route}${language} has arrow links`).toBeGreaterThan(0);
          await expect(page.locator('svg.link-arrow')).toHaveCount(arrowCount);

          for (const link of await arrowLinks.all()) {
            const label = (await link.innerText()).replace(/\s+/g, ' ').trim();
            await expect(link).toHaveAccessibleName(label);
            const arrow = link.locator('svg.link-arrow');
            await expect(arrow).toHaveAttribute('aria-hidden', 'true');
            await expect(arrow).toHaveAttribute('focusable', 'false');
            await expect(arrow).toHaveAttribute('viewBox', '0 0 16 16');
            const icon = await arrow.evaluate(element => ({
              width: element.getBoundingClientRect().width,
              height: element.getBoundingClientRect().height,
              stroke: getComputedStyle(element.querySelector('path')).stroke
            }));
            expect(icon.width).toBeGreaterThan(0);
            expect(icon.height).toBeGreaterThan(0);
            expect(icon.stroke).not.toBe('none');
          }
        }
      }
    });

    test('work page and Pyro Lazuli are accessible from previews', async ({ page, base }) => {
      for (const route of ['/services', '/work']) {
        await page.goto(`${base}${route}`);
        const project = page.getByRole('link', { name: 'Visit Pyro Lazuli' });
        await expect(project).toHaveAttribute('href', 'https://pyrolazuli.com/');
        await expect(project).toHaveAttribute('target', '_blank');
        await expect(project).toHaveAttribute('rel', 'noopener noreferrer');
        const card = route === '/work' ? page.locator('.smile-card') : page.locator('.smile-visual');
        const instagram = card.getByRole('link', { name: 'Instagram', exact: true });
        await expect(instagram).toHaveAttribute('href', 'https://instagram.com/pyrolazuli');
        await expect(instagram).toHaveAttribute('target', '_blank');
        await expect(instagram).toHaveAttribute('rel', 'noopener noreferrer');
        const spotify = card.getByRole('link', { name: 'Spotify', exact: true });
        await expect(spotify).toHaveAttribute('href', 'https://open.spotify.com/artist/6CmWmR7xUuaJbf1rmk2Xyn?si=WcvzqwaMRamsc7MdAZPOCQ');
        await expect(spotify).toHaveAttribute('target', '_blank');
        await expect(spotify).toHaveAttribute('rel', 'noopener noreferrer');
        const appleMusic = card.getByRole('link', { name: 'Apple Music', exact: true });
        await expect(appleMusic).toHaveAttribute('href', 'https://music.apple.com/us/artist/pyro-lazuli/6841244929');
        await expect(appleMusic).toHaveAttribute('target', '_blank');
        await expect(appleMusic).toHaveAttribute('rel', 'noopener noreferrer');
        if (route !== '/work') {
          await page.getByRole('link', { name: 'Explore all work' }).click();
          await expect(page).toHaveURL(`${base}/work`);
        }
      }
      await expect(page.locator('#work .project-card')).toHaveCount(7);
      await expect(page.locator('#concepts .project-card')).toHaveCount(2);
      await expect(page.locator('nav a[aria-current="page"]')).toHaveText('Work');
    });

    test('résumé viewer and download', async ({ page, base }) => {
      await page.goto(`${base}/resume/`);
      const viewer = page.locator('iframe[title="Isaiah Yoon\'s résumé PDF"]');
      await expect(viewer).toBeVisible();
      await expect(viewer).toHaveAttribute('src', '/assets/resume.pdf#view=FitH');
      const viewerSize = await viewer.boundingBox();
      expect(viewerSize.width).toBeLessThanOrEqual(viewport.width);
      expect(viewerSize.height).toBeGreaterThanOrEqual(480);
      if (viewport.name === 'iphone-17' || viewport.name === 'galaxy-s23') {
        expect(viewerSize.y, 'Résumé preview starts within the initial viewport').toBeLessThanOrEqual(viewport.height * 0.65);
      }
      const pdfLink = page.getByRole('link', { name: 'open the résumé PDF' });
      await expect(pdfLink).toHaveAttribute('href', '/assets/resume.pdf#view=FitH');
      await expect(pdfLink).toHaveAttribute('target', '_blank');
      await expect(pdfLink).toHaveAttribute('rel', 'noopener noreferrer');
      // Headless Chromium cannot display PDFs; use HTML to verify the new-tab navigation.
      await page.context().route('**/assets/resume.pdf', route => route.fulfill({ contentType: 'text/html', body: 'Résumé PDF' }));
      const [pdfTab] = await Promise.all([page.waitForEvent('popup'), pdfLink.click()]);
      await expect(pdfTab).toHaveURL(`${base}/assets/resume.pdf#view=FitH`);
      await pdfTab.close();
      await page.context().unroute('**/assets/resume.pdf');
    });

    test('services, previews, and project contact', async ({ page, base }) => {
      await page.goto(`${base}/services`);
      const servicesBackground = await page.locator('.page-hero-background').evaluate(container => {
        const bounds = container.getBoundingClientRect();
        return {
          left: bounds.left,
          right: bounds.right,
          viewport: document.documentElement.clientWidth,
          background: getComputedStyle(container).backgroundImage,
          heroBackground: getComputedStyle(container.querySelector('.page-hero')).backgroundImage
        };
      });
      expect(servicesBackground.left).toBe(0);
      expect(servicesBackground.right).toBe(servicesBackground.viewport);
      expect(servicesBackground.background).toContain('radial-gradient');
      expect(servicesBackground.heroBackground).toBe('none');
      const preview = page.locator('.featured-work');
      const previewInstagram = preview.locator('.word-visual').getByRole('link', { name: 'Instagram', exact: true });
      await expect(previewInstagram).toHaveAttribute('href', 'https://instagram.com/theamazingwordapp');
      await expect(previewInstagram).toHaveAttribute('target', '_blank');
      await expect(previewInstagram).toHaveAttribute('rel', 'noopener noreferrer');
      const previewChurchInstagram = preview.locator('.church-visual').getByRole('link', { name: 'Instagram', exact: true });
      await expect(previewChurchInstagram).toHaveAttribute('href', 'https://instagram.com/immanuelchurchofamerica');
      await expect(previewChurchInstagram).toHaveAttribute('target', '_blank');
      await expect(previewChurchInstagram).toHaveAttribute('rel', 'noopener noreferrer');
      for (const [name, url] of [['Visit The Amazing Word', 'https://theamazingword.org/about'], ['Visit the church website', 'https://immanuelchurchofamerica.org'], ['Visit David’s Stones Golf Club', 'https://davidsstonesgolfclub.com/'], ['Visit Pyro Lazuli', 'https://pyrolazuli.com/']]) {
        const previewLink = preview.getByRole('link', { name });
        await expect(previewLink).toBeVisible();
        await expect(previewLink).toHaveAttribute('href', url);
        await expect(previewLink).toHaveAttribute('target', '_blank');
        await expect(previewLink).toHaveAttribute('rel', 'noopener noreferrer');
        const destination = new URL(url).href;
        await page.context().route(destination, route => route.fulfill({ contentType: 'text/html', body: name }));
        const [projectTab] = await Promise.all([page.waitForEvent('popup'), previewLink.click()]);
        await expect(projectTab).toHaveURL(destination);
        await projectTab.close();
        await page.context().unroute(destination);
      }
      await expect(page).toHaveURL(`${base}/services`);
      if (viewport.width <= 402) {
        const layout = await page.evaluate(() => ({
          offerTop: document.querySelector('.service-section').getBoundingClientRect().top + window.scrollY,
          cards: [...document.querySelectorAll('.featured-project')].map(card => ({
            top: card.getBoundingClientRect().top,
            width: card.clientWidth,
            scroll: card.scrollWidth
          }))
        }));
        expect(layout.offerTop, 'The offer follows compact project previews on mobile').toBeLessThan(1250);
        expect(layout.cards[1].top).toBe(layout.cards[0].top);
        for (const card of layout.cards) expect(card.scroll).toBeLessThanOrEqual(card.width);
        if (viewport.name === 'mobile-small') {
          const fallbackFonts = await page.addStyleTag({ content: ':root { --sans: Arial, sans-serif; --serif: Georgia, serif; } .featured-project .project-links .project-link { letter-spacing: .08em; }' });
          const linkRows = await preview.locator('.word-visual .project-link').evaluateAll(links => links.map(link => link.getBoundingClientRect().top));
          expect(linkRows[1], 'The layout remains compact when project links wrap').toBeGreaterThan(linkRows[0]);
          const fallbackOfferTop = await page.locator('.service-section').evaluate(element => element.getBoundingClientRect().top + window.scrollY);
          expect(fallbackOfferTop, 'The offer remains compact with wider fallback text').toBeLessThan(1300);
          const fallbackDimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
          expect(fallbackDimensions.scroll).toBeLessThanOrEqual(fallbackDimensions.viewport);
          await fallbackFonts.evaluate(element => element.remove());
        }
      }
      await expect(page.locator('.service-hero a[href="/contact"], .service-hero a[href="/#work"]')).toHaveCount(0);
      await expect(page.locator('.service-audiences li')).toHaveText(['Businesses', 'Nonprofits', 'Churches', 'Other projects']);
      await page.getByRole('link', { name: 'Explore independent concept designs' }).click();
      await expect(page).toHaveURL(`${base}/work#concepts`);
      await expect(page.locator('#concepts h2')).toBeVisible();
      await page.goto(`${base}/services`);
      await expect(page.getByRole('heading', { name: 'What your website can include' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Website launches start at $1,000.' })).toBeVisible();
      await expect(page.locator('.service-pricing')).toContainText('online booking, e-commerce, or custom integrations');
      await expect(page.locator('.service-project-scope')).toContainText('Your quote will specify the pages, features, and revision rounds included.');
      await expect(page.locator('.service-pricing h4')).toHaveText(['Payment schedule', 'After launch & ongoing costs']);
      await expect(page.locator('.service-post-launch')).toHaveText('Updates and additional work after launch are $100 per hour. We’ll discuss the work and estimated cost before proceeding. Corrections to meet the agreed requirements are included at no extra charge.');
      await expect(page.locator('.service-pricing')).toContainText('separate costs');
      await expect(page.locator('.service-hosting')).toContainText('For simple websites, hosting can be $0/month, depending on the provider and plan limits.');
      await expect(page.locator('.service-payment-schedule')).toHaveText('50% to begin. 50% before launch. After we sign the agreement, half is paid before work begins. The rest is paid after you approve a working website preview, before launch. For a $1,000 project, that’s $500 upfront and $500 before launch.');
      await expect(page.locator('.service-payment')).toHaveText('Payment accepted through Venmo, Cash App, Zelle, or cash. Payment details are provided after we agree on the project.');
      await expect(page.locator('.approach-steps li').nth(1)).toContainText('We’ll confirm the scope, timing, price, and payment schedule in a written agreement before work begins.');
      await expect(page.locator('.approach-steps li')).toHaveCount(3);
      await expect(page.locator('main a[href="/contact"]')).toHaveCount(1);
      await expect(page.locator('main a[href^="mailto:"], main a[href^="sms:"]')).toHaveCount(0);
      const projectContact = page.locator('.invitation').getByRole('link', { name: 'Tell me about your project' });
      await expect(projectContact).toHaveAttribute('href', '/contact');
      await projectContact.click();
      await expect(page).toHaveURL(`${base}/contact`);
    });

    test('contact page and navigation', async ({ page, base }) => {
      await page.goto(`${base}/services`);
      await page.locator('nav').getByRole('link', { name: 'Contact', exact: true }).click();
      await expect(page).toHaveURL(`${base}/contact`);
      await expect(page.getByRole('heading', { name: 'Let’s start a conversation.' })).toBeVisible();
      const contactBackground = await page.locator('main').evaluate(main => {
        const bounds = main.getBoundingClientRect();
        return {
          left: bounds.left,
          right: bounds.right,
          viewport: document.documentElement.clientWidth,
          background: getComputedStyle(main).backgroundImage,
          heroBackground: getComputedStyle(main.querySelector('.page-hero')).backgroundImage
        };
      });
      expect(contactBackground.left).toBe(0);
      expect(contactBackground.right).toBe(contactBackground.viewport);
      expect(contactBackground.background).toContain('radial-gradient');
      expect(contactBackground.heroBackground).toBe('none');
      await expect(page.locator('main h1, main h2')).toHaveCount(1);
      await expect(page.locator('main').getByRole('link', { name: 'isaiahyoon22@gmail.com' })).toHaveAttribute('href', 'mailto:isaiahyoon22@gmail.com');
      await expect(page.locator('main').getByRole('link', { name: '(323) 774-8524' })).toHaveAttribute('href', 'sms:+13237748524');
      const contactRows = await page.locator('.contact-list article').evaluateAll(rows => rows.map(row => {
        const rect = row.getBoundingClientRect();
        return { left: rect.left, height: rect.height, scroll: row.scrollWidth, width: row.clientWidth };
      }));
      expect(contactRows).toHaveLength(3);
      for (const row of contactRows) {
        expect(row.left).toBe(contactRows[0].left);
        expect(row.height).toBeLessThanOrEqual(100);
        expect(row.scroll).toBeLessThanOrEqual(row.width);
      }
      if (viewport.width === 320) {
        await page.addStyleTag({ content: '.footer div { font-size: 16px; }' });
        const { scroll, width } = await page.locator('.footer').evaluate(footer => ({
          scroll: footer.scrollWidth, width: footer.clientWidth
        }));
        expect(scroll, 'Footer with larger text at 320px').toBeLessThanOrEqual(width);
      }
    });
  });
}

test('all site links highlight on keyboard focus without motion or changed destinations', async ({ page, base }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/', '/work', '/services', '/contact', '/resume']) {
    await page.goto(`${base}${route}`);
    await page.mouse.move(0, 0);
    for (const link of await page.locator('a[href]').all()) {
      const href = await link.getAttribute('href');
      const idleShadow = await link.evaluate(element => getComputedStyle(element).textShadow);
      await link.focus();
      const focused = await link.evaluate(element => {
        const style = getComputedStyle(element);
        return {
          shadow: style.textShadow,
          outline: style.outlineStyle,
          translate: style.translate,
          transition: style.transitionDuration,
          arrowsStill: [...element.querySelectorAll('.link-arrow')].every(arrow => getComputedStyle(arrow).translate === 'none')
        };
      });
      expect(focused.shadow, `${route}: ${href}`).not.toBe(idleShadow);
      expect(focused.outline).not.toBe('none');
      expect(focused.translate).toBe('none');
      expect(focused.transition).toBe('0s');
      expect(focused.arrowsStill).toBe(true);
      await expect(link).toHaveAttribute('href', href);
    }
  }
});

test('navigation, buttons, and text links animate on hover', async ({ page, base }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  for (const selector of ['.brand', 'nav a', '.language-switch', '.button-dark', '.text-link', '.button-light', '.footer-brand', '.footer a[href^="mailto:"]']) {
    const link = page.locator(selector).first();
    await link.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const idle = await link.evaluate(element => ({
      shadow: getComputedStyle(element).textShadow,
      underline: getComputedStyle(element).textUnderlineOffset
    }));
    await link.hover();
    await expect.poll(() => link.evaluate(element => getComputedStyle(element).textShadow)).not.toBe(idle.shadow);
    await expect.poll(() => link.evaluate(element => getComputedStyle(element).textUnderlineOffset)).not.toBe(idle.underline);
    if (selector === '.brand' || selector === '.footer-brand') {
      for (const state of ['hover', 'focus']) {
        if (state === 'focus') await link.focus();
        expect(await link.evaluate(element => getComputedStyle(element, '::after').content)).toBe('none');
        expect(await link.evaluate(element => getComputedStyle(element).textDecorationLine)).toBe('none');
      }
    }
    if (await link.locator('.link-arrow').count()) {
      await expect.poll(() => link.locator('.link-arrow').evaluate(element => parseFloat(getComputedStyle(element).translate))).toBeGreaterThan(0);
    }
    if (await link.evaluate(element => element.classList.contains('button'))) {
      expect(await link.evaluate(element => getComputedStyle(element).backgroundImage)).not.toBe('none');
      await expect.poll(() => link.evaluate(element => parseFloat(getComputedStyle(element).translate.split(' ')[1]))).toBeLessThan(0);
    }
  }
});

test('Pyro Lazuli links form two rows on smaller screens in both languages', async ({ page, base }) => {
  for (const width of [320, 360, 402, 600, 768, 980]) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of ['', '?lang=ko']) {
      for (const route of ['/work', '/services']) {
        await page.goto(`${base}${route}${language}`);
        const card = page.locator(route === '/work' ? '.smile-card' : '.featured-project.smile-visual');
        await card.scrollIntoViewIfNeeded();
        const boxes = await card.locator('.project-links a').evaluateAll(links => links.map(link => {
          const bounds = link.getBoundingClientRect();
          const container = link.parentElement.getBoundingClientRect();
          return {
            x: bounds.x,
            y: bounds.y,
            bottom: bounds.bottom,
            contained: bounds.left >= container.left && bounds.right <= container.right,
            fits: link.scrollWidth <= link.clientWidth
          };
        }));
        expect(boxes).toHaveLength(4);
        expect(boxes[0].y).toBeCloseTo(boxes[1].y, 0);
        expect(boxes[2].y).toBeCloseTo(boxes[3].y, 0);
        expect(boxes[0].x).toBeCloseTo(boxes[2].x, 0);
        expect(boxes[1].x).toBeCloseTo(boxes[3].x, 0);
        expect(boxes[2].y).toBeGreaterThanOrEqual(Math.max(boxes[0].bottom, boxes[1].bottom));
        for (const box of boxes) {
          expect(box.contained, `${route}${language} at ${width}px`).toBe(true);
          expect(box.fits, `${route}${language} at ${width}px`).toBe(true);
        }
        await expect(card.locator('.project-links a').nth(2)).toHaveText('Spotify');
        await expect(card.locator('.project-links a').nth(3)).toHaveText('Apple Music');
      }
    }
  }
});

test('project card effects support hover, keyboard focus, and reduced motion', async ({ page, base }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of ['/work', '/services']) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`${base}${route}`);
    const card = page.locator(route === '/work' ? '.project-card' : '.featured-project').first();
    await card.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const idleShadow = await card.evaluate(element => getComputedStyle(element).boxShadow);
    await card.hover();
    await expect.poll(() => card.evaluate(element => getComputedStyle(element, '::after').opacity)).toBe('1');
    expect(await card.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe(idleShadow);
    if (route === '/work') {
      const preview = card.locator('.project-visual > :not(.visual-label)').first();
      await expect.poll(() => preview.evaluate(element => Number(getComputedStyle(element).scale))).toBeGreaterThan(1);
    }
    await page.mouse.move(0, 0);
    await card.locator('.project-link').first().focus();
    await expect.poll(() => card.evaluate(element => getComputedStyle(element, '::after').opacity)).toBe('1');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await card.evaluate(element => getComputedStyle(element).translate)).toBe('none');
    expect(await card.evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
    expect(await card.locator('.link-arrow').first().evaluate(element => getComputedStyle(element).translate)).toBe('none');
    if (route === '/work') {
      expect(await card.locator('.project-visual > :not(.visual-label)').first().evaluate(element => getComputedStyle(element).scale)).toBe('none');
    }
  }
});

test('last three work previews have distinct tilted offsets without clipping', async ({ page, base }) => {
  for (const width of [1440, 980, 768, 391, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/work`);
    const previews = await page.locator('.smile-frame, .basketball-frame, .atlanta-frame').evaluateAll(frames => frames.map(frame => {
      const transform = new DOMMatrix(getComputedStyle(frame).transform);
      const bounds = frame.getBoundingClientRect();
      const container = frame.parentElement.getBoundingClientRect();
      return {
        angle: Math.atan2(transform.b, transform.a) * 180 / Math.PI,
        offset: transform.f,
        contained: bounds.left >= container.left && bounds.right <= container.right &&
          bounds.top >= container.top && bounds.bottom <= container.bottom
      };
    }));
    expect(previews.map(preview => Math.round(preview.angle))).toEqual([-3, 3, -2]);
    for (const preview of previews) {
      expect(preview.offset).toBeLessThan(0);
      expect(preview.contained, `${width}px: ${JSON.stringify(previews)}`).toBe(true);
    }
  }
});

test('work preview labels remain unboxed and legible against their backgrounds', async ({ page, base }) => {
  for (const width of [1440, 980, 768, 391, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/work`);
    const visuals = page.locator('#work .project-visual');
    for (const visual of await visuals.all()) {
      const label = visual.locator('.visual-label');
      const details = await label.evaluate(element => {
        const labelBounds = element.getBoundingClientRect();
        const visualBounds = element.parentElement.getBoundingClientRect();
        const frameBounds = element.previousElementSibling.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          x: labelBounds.left - visualBounds.left,
          y: labelBounds.top - visualBounds.top,
          width: labelBounds.width,
          height: labelBounds.height,
          color: style.color,
          background: style.backgroundColor,
          border: style.borderTopWidth,
          separate: labelBounds.top >= frameBounds.bottom
        };
      });
      expect(details.background).toBe('rgba(0, 0, 0, 0)');
      expect(details.border).toBe('0px');
      expect(details.separate, `${width}px ${await label.textContent()}`).toBe(true);
      await label.evaluate(element => { element.style.visibility = 'hidden'; });
      const screenshot = await visual.screenshot();
      const contrast = await page.evaluate(async ({ image, details }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext('2d');
        context.drawImage(bitmap, 0, 0);
        const colors = details.color.match(/\d+/g).map(Number);
        const luminance = rgb => {
          const channels = rgb.map(value => {
            const s = value / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        };
        const foreground = luminance(colors);
        const pixels = context.getImageData(Math.floor(details.x), Math.floor(details.y), Math.ceil(details.width), Math.ceil(details.height)).data;
        let minimum = Infinity;
        for (let i = 0; i < pixels.length; i += 4) {
          const background = luminance([pixels[i], pixels[i + 1], pixels[i + 2]]);
          minimum = Math.min(minimum, (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05));
        }
        return minimum;
      }, { image: screenshot.toString('base64'), details });
      expect(contrast, `${width}px ${await label.textContent()}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('project cards retain their links and brand marks in both languages', async ({ page, base }) => {
  const projects = [
    { selector: 'word', title: 'The Amazing Word', site: 'https://theamazingword.org/about', instagram: 'https://instagram.com/theamazingwordapp', logo: '/assets/the-amazing-word-logo.png' },
    { selector: 'church', title: 'Immanuel Church of America', site: 'https://immanuelchurchofamerica.org', instagram: 'https://instagram.com/immanuelchurchofamerica', logo: '/assets/immanuel-logo.png' },
    { selector: 'stones', title: 'David’s Stones Golf Club', site: 'https://davidsstonesgolfclub.com/', instagram: 'https://instagram.com/davidsstonesgolfclub', logo: '/assets/david-stones-golf-club-logo.png' },
    { selector: 'hrr', title: 'Human Rhythm Records', site: 'https://humanrhythmrecords.com/', instagram: 'https://instagram.com/humanrhythmrecords', logo: '/assets/human-rhythm-records-logo.png', serviceLogo: '/assets/human-rhythm-records-logo-light.png' },
    { selector: 'smile', title: 'Pyro Lazuli', site: 'https://pyrolazuli.com/', instagram: 'https://instagram.com/pyrolazuli', spotify: 'https://open.spotify.com/artist/6CmWmR7xUuaJbf1rmk2Xyn?si=WcvzqwaMRamsc7MdAZPOCQ', appleMusic: 'https://music.apple.com/us/artist/pyro-lazuli/6841244929', logo: '/assets/pyro-lazuli-monogram.png' },
    { selector: 'basketball', title: 'Yoon Basketball Training', site: 'https://yoonbasketballtraining.com/', instagram: 'https://instagram.com/yoonbasketballtraining', logo: '/assets/ybt-logo.png' },
    { selector: 'atlanta', title: 'Atlanta Coding Academy', site: 'https://atlantacodingacademy.org/', instagram: 'https://instagram.com/atlantacodingacademy', logo: '/assets/atlanta-coding-academy-logo.png' },
  ];
  const concepts = [
    { selector: 'academy', title: 'Doan Math Academy', wordmark: 'DMA' },
    { selector: 'cafe', title: 'The Café', wordmark: 'THE CAFÉ' }
  ];
  for (const language of ['', '?lang=ko']) {
    for (const route of ['/work', '/services']) {
      await page.goto(`${base}${route}${language}`);
      for (const project of projects) {
        const card = page.locator(route === '/work' ? `.${project.selector}-card` : `.featured-project.${project.selector}-visual`);
        await expect(card.getByRole('heading', { name: project.title })).toHaveCount(1);
        const site = card.locator('.project-link:not(.instagram-link):not(.spotify-link):not(.apple-music-link)');
        const instagram = card.locator('.instagram-link');
        await expect(site).toHaveAttribute('href', project.site);
        await expect(instagram).toHaveAttribute('href', project.instagram);
        if (project.spotify) {
          await expect(card.locator('.spotify-link')).toHaveAttribute('href', project.spotify);
          await expect(card.locator('.apple-music-link')).toHaveAttribute('href', project.appleMusic);
        }
        if (project.logo) {
          const logoPath = route === '/services' ? project.serviceLogo ?? project.logo : project.logo;
          const logo = card.locator(`img[src="${logoPath}"]`);
          await expect(logo).toBeVisible();
          expect(await logo.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
          if (logoPath.endsWith('.png')) {
            const edgeAlpha = await logo.evaluate(image => {
              const canvas = document.createElement('canvas');
              canvas.width = image.naturalWidth;
              canvas.height = image.naturalHeight;
              const context = canvas.getContext('2d');
              context.drawImage(image, 0, 0);
              const { width, height } = canvas;
              return [
                context.getImageData(0, 0, 1, 1).data[3],
                context.getImageData(width - 1, 0, 1, 1).data[3],
                context.getImageData(0, height - 1, 1, 1).data[3],
                context.getImageData(width - 1, height - 1, 1, 1).data[3],
              ];
            });
            expect(edgeAlpha).toEqual([0, 0, 0, 0]);
          }
          if (project.selector === 'hrr') {
            const opaqueWhitePixels = await logo.evaluate(image => {
              const canvas = document.createElement('canvas');
              canvas.width = image.naturalWidth;
              canvas.height = image.naturalHeight;
              const context = canvas.getContext('2d');
              context.drawImage(image, 0, 0);
              const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
              let count = 0;
              for (let index = 0; index < pixels.length; index += 4) {
                if (pixels[index] > 245 && pixels[index + 1] > 245 && pixels[index + 2] > 245 && pixels[index + 3] > 240) count++;
              }
              return count;
            });
            expect(opaqueWhitePixels).toBe(0);
          }
        }
        for (const link of [site, instagram]) {
          await expect(link).toHaveAttribute('target', '_blank');
          await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        }
        if (language) await expect(site).toContainText('방문하기');
      }
      for (const concept of concepts) {
        const card = page.locator(route === '/work' ? `.${concept.selector}-concept` : `.featured-project.${concept.selector}-visual`);
        await expect(card.getByRole('heading', { name: concept.title })).toHaveCount(1);
        const wordmark = card.locator(route === '/work' ? '.concept-wordmark' : '.project-brand-wordmark');
        await expect(wordmark).toHaveText(concept.wordmark);
      }
      if (route === '/work') {
        await expect(page.locator('.atlanta-card .project-body > p:not(.project-kicker)')).toContainText(language ? '준비 단계' : 'pre-launch');
        const boxes = await page.locator('.smile-card, .basketball-card, .atlanta-card').evaluateAll(cards => cards.map(card => {
          const box = card.getBoundingClientRect();
          return { x: box.x, y: box.y, width: box.width };
        }));
        expect(boxes[0].y).toBe(boxes[1].y);
        expect(boxes[0].width).toBeCloseTo(boxes[1].width, 0);
        expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
        expect(boxes[2].width).toBeGreaterThan(boxes[0].width * 1.9);
      } else {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const next = page.locator('.carousel-next');
        for (let i = 0; i < 5; i++) await next.click();
        await expect(page.locator('.carousel-position')).toHaveText('06 / 09');
        await expect(page.locator('.carousel-position')).toHaveAttribute('aria-label', /Yoon Basketball Training/);
        await next.click();
        await expect(page.locator('.carousel-position')).toHaveText('07 / 09');
        await expect(page.locator('.carousel-position')).toHaveAttribute('aria-label', /Atlanta Coding Academy/);
      }
    }
  }
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto(`${base}/work`);
  const mobileBoxes = await page.locator('.smile-card, .basketball-card, .atlanta-card').evaluateAll(cards => cards.map(card => {
    const box = card.getBoundingClientRect();
    return { y: box.y, width: box.width };
  }));
  expect(mobileBoxes[1].y).toBeGreaterThan(mobileBoxes[0].y);
  expect(mobileBoxes[2].y).toBeGreaterThan(mobileBoxes[1].y);
  expect(mobileBoxes[2].width).toBeCloseTo(mobileBoxes[0].width, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('work carousel stays still until manually navigated', async ({ page, base }) => {
  await page.clock.install();
  await page.goto(`${base}/services`);
  const carousel = page.locator('.featured-work');
  const position = carousel.locator('.carousel-position');
  await carousel.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(position).toHaveText('01 / 09');
  await expect(carousel.locator('.carousel-controls button')).toHaveCount(2);
  await page.clock.fastForward(21000);
  await expect(position).toHaveText('01 / 09');
  await carousel.getByRole('button', { name: 'Next project' }).click();
  await expect(position).toHaveText('02 / 09');
  await page.mouse.move(0, 0);
  await page.locator('h1').click();
  await page.clock.fastForward(21000);
  await expect(position).toHaveText('02 / 09');
});

test('work carousel supports reduced motion and wraparound', async ({ page, base }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto(`${base}/services?lang=ko`);
  const carousel = page.getByRole('region', { name: '작업 모음' });
  const position = carousel.locator('.carousel-position');
  await carousel.scrollIntoViewIfNeeded();
  await page.clock.fastForward(15000);
  await expect(position).toHaveText('01 / 09');
  await carousel.getByRole('button', { name: '이전 작업' }).click();
  await expect(position).toHaveText('09 / 09');
  await expect(position).toHaveAttribute('aria-label', '9개 중 9번째 작업: The Café');
  await expect.poll(async () => carousel.locator('.featured-grid').evaluate(track => {
    const trackBounds = track.getBoundingClientRect();
    const cardBounds = track.lastElementChild.getBoundingClientRect();
    return Math.abs((trackBounds.left + trackBounds.width / 2) - (cardBounds.left + cardBounds.width / 2));
  })).toBeLessThan(2);
  await carousel.getByRole('button', { name: '다음 작업' }).click();
  await expect(position).toHaveText('01 / 09');
});

test('work cards remain available without JavaScript', async ({ browser, base }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(`${base}/services`);
    await expect(page.locator('.featured-project')).toHaveCount(9);
    await expect(page.locator('.carousel-controls')).toBeHidden();
    await expect(page.getByRole('link', { name: 'View The Café concept' })).toBeVisible();
  } finally {
    await context.close();
  }
});
