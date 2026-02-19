import { test, expect } from '@playwright/test';
import { WalletPage } from '../pages/WalletPage';
import { SharedSteps } from './shared-steps';
import { SideMenu } from '../pages/components/SideMenu';
import { MultiUser } from '../utils/MultiUser';
import { Header } from '../pages/components/Header';

test("Wallet: deposit updates balance in wallet and header", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Viewer", { storageState: "storage/Viewer.json" });

  await mu.as("Viewer", "Make wallet deposit", async (page) => {
    const wallet = new WalletPage(page);
    const sharedSteps = new SharedSteps();
    const sideMenu = new SideMenu(page);
    const header = new Header(page);

    await sideMenu.open();
    await sideMenu.goToWallet();
    await wallet.expectOpened();
    
    const isBalanceVisible = await wallet.balanceAmount.isVisible({ timeout: 10_000 });
    var balanceBefore = (await wallet.balanceAmount.textContent())?.replaceAll('$', '');
    var balanceFromHeaderBefore = await header.getUsdText();
    
    const amount = 123.45;
    await sharedSteps.deposit(page, amount);

    var balanceAfter = (await wallet.balanceAmount.textContent())?.replaceAll('$', '');
    var balanceFromHeaderAfter = await header.getUsdText();

    expect.soft(Number(balanceBefore) + amount).toBeCloseTo(Number(balanceAfter), 2);
    expect.soft(Number(balanceFromHeaderBefore) + amount).toBeCloseTo(Number(balanceFromHeaderAfter), 2);
  });

  await mu.close();
});