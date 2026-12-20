import {test,expect} from '@playwright/test';

test('inner pages support keyboard bypass and unrestricted browser zoom',async({page})=>{
    for(const route of ['/Catalogo','/admin/login']){
        await page.goto(route);
        expect(await page.locator('meta[name="viewport"]').getAttribute('content')).not.toMatch(/maximum-scale|user-scalable\s*=\s*no/);
        await page.keyboard.press('Tab');
        const skip=page.getByRole('link',{name:'Ir para o conteúdo',exact:true});
        await expect(skip).toBeFocused();
        await expect(skip).toBeInViewport();
        await page.keyboard.press('Enter');
        await expect(page.locator('main')).toBeFocused();
        await expect(page.getByRole('heading',{level:1})).toBeVisible();
    }
});

test('inner mobile menu exposes keyboard and touch navigation',async({page})=>{
    await page.setViewportSize({width:360,height:640});
    await page.goto('/Catalogo');
    const toggle=page.getByRole('button',{name:'Abrir menu de navegação'});
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Login Administrativo',exact:true})).toBeVisible();
    // Bootstrap completes its collapse transition before accepting another toggle.
    await expect(page.locator('#innerMenu')).toHaveClass(/show/);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','false');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
