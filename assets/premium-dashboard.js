'use strict';

(() => {
    const navigation = document.querySelector('.premium-navigation');

    if (!navigation) return;

    const desktop = window.matchMedia('(min-width: 801px)');

    const syncNavigation = () => {
        navigation.open = desktop.matches;
    };

    syncNavigation();

    desktop.addEventListener('change', syncNavigation);
})();


// D.9.5.6.1 - Account dropdown behaviour

(() => {
    const account = document.querySelector('.premium-account-menu');
    const navigation = document.querySelector('.premium-navigation');

    if (!account) return;

    document.addEventListener('click', event => {
        if (account.open && !account.contains(event.target)) {
            account.open = false;
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && account.open) {
            account.open = false;
            account.querySelector('summary').focus();
        }
    });

    if (navigation) {
        navigation.addEventListener('toggle', () => {
            account.open = false;
        });
    }
})();
