import { test, expect } from '@playwright/test';
import { WalletPage } from '../pages/WalletPage';
import { SharedSteps } from './shared-steps';
import { SideMenu } from '../pages/components/SideMenu';
import { MultiUser } from '../utils/MultiUser';
import { Header } from '../pages/components/Header';

test("Deposit", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Viewer", { storageState: "storage/Viewer.json" });

  await mu.as("Viewer", "Deposit", async (page) => {
    const wallet = new WalletPage(page);
    const sharedSteps = new SharedSteps();
    const sideMenu = new SideMenu(page);
    const header = new Header(page);

    await sideMenu.open();
    await sideMenu.goToWallet();
    await wallet.expectOpened();
    
    var balanceBefore = await wallet.balanceAmount.textContent();
    var balanceFromHeaderBefore = await header.getUsdText();
    
    const amount = 123.45;
    await sharedSteps.deposit(page, amount);

    var balanceAfter = await wallet.balanceAmount.textContent();
    var balanceFromHeaderAfter = await header.getUsdText();

    expect(Number(balanceBefore) + amount).toEqual(Number(balanceAfter));
    expect(Number(balanceFromHeaderBefore) + amount).toEqual(Number(balanceFromHeaderAfter));
  });

  await mu.close();
});