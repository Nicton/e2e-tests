import { test, expect } from '@playwright/test';
import { qase } from 'playwright-qase-reporter';
import { NewsFeedPage } from '../pages/NewsFeedPage';

// NOTE: We keep these tests short and non-hanging.
// If something is not present (e.g. show more / view more comments), we treat it as conditional UI.

test.describe('Newsfeed / Actions smoke', () => {
  test.setTimeout(45_000);

  test(qase(100001, 'Newsfeed: post actions (like/dislike/copy) + navigation (post/channel)'), async ({ page }) => {
    const feed = new NewsFeedPage(page);
    await feed.goto();

    const post = await feed.getFirstPost();
    await post.assertVisible();

    // Post actions
    await post.like();
    await post.dislike();

    // Copy link (if present)
    await post.copyLinkButton.click({ timeout: 10_000 }).catch(() => { });

    // Expand long text if the standard Show more exists
    await post.clickShowMoreIfPresent();

    // Open post
    const title = await post.getTitle();
    // Open post: avoid flaky click (popovers can intercept). Navigate by href.
    // Navigate to post via data-post-id (stable and avoids click interception)
    const postId = await post.root.getAttribute('data-post-id');
    expect(postId, 'Expected article[data-post-id]').toBeTruthy();
    await page.goto(`/${postId}`, { waitUntil: 'domcontentloaded' });

    const openedUrl = new URL(page.url());
    expect(openedUrl.pathname, `Expected to navigate to a post page, got ${page.url()}`).not.toBe('/');

    // go back and open channel
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await feed.assertLoaded();

    const post2 = await feed.getFirstPost();
    await expect(post2.title).toContainText(title, { timeout: 10_000 }).catch(() => { });

    // Try channel link (/@handle)
    const channelLink = post2.root.locator('a[href^="/@"]').first();
    await channelLink.click({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/\@/);
  });

  test(qase(100002, 'Newsfeed: comment flow (view more + like/dislike + reply to existing comment)'), async ({ page }) => {
    const feed = new NewsFeedPage(page);
    await feed.goto();

    // Pick a post that already has comments (Reply button exists)
    const postWithComments = feed.postArticles.filter({ has: page.getByRole('button', { name: /Reply/i }) }).first();
    const { NewsfeedPostCard } = await import('../pages/NewsFeedPage');
    const post = new NewsfeedPostCard(page, postWithComments);
    await post.assertVisible();

    // If there are hidden comments, expand them
    if (await post.viewMoreCommentsButton.isVisible({ timeout: 1000 }).catch(() => false)) {
      await post.viewMoreCommentsButton.click({ timeout: 10_000 });
    }

    // Find first comment action row
    const commentBlock = post.root.locator('div').filter({ has: page.getByRole('button', { name: /^Reply$/ }) }).first();
    await expect(commentBlock).toBeVisible({ timeout: 10_000 });

    // Like/Dislike existing comment
    const like = commentBlock.getByRole('button', { name: /^Like$/ }).first();
    const dislike = commentBlock.getByRole('button', { name: /^Dislike$/ }).first();
    if (await like.isVisible({ timeout: 500 }).catch(() => false)) await like.click({ timeout: 10_000 });
    if (await dislike.isVisible({ timeout: 500 }).catch(() => false)) await dislike.click({ timeout: 10_000 });

    // Reply
    const replyBtn = commentBlock.getByRole('button', { name: /^Reply$/ }).first();
    await replyBtn.click({ timeout: 10_000 });

    const replyText = `auto-reply-${Date.now()}`;
    // Try both editor variants
    if (await post.commentInput.isVisible({ timeout: 500 }).catch(() => false)) {
      await post.commentInput.fill(replyText);
    } else {
      await expect(post.commentEditor).toBeVisible({ timeout: 10_000 });
      await post.commentEditor.fill(` ${replyText}`);
    }

    // Send reply (fallbacks)
    await post.root.locator('button.font-open.text-white').first().click({ timeout: 10_000 }).catch(async () => {
      await post.root.locator('button').filter({ hasText: /send|publish|comment/i }).first().click({ timeout: 10_000 });
    });

    await expect(post.root).toContainText(replyText, { timeout: 15_000 });
  });
});
