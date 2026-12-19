import { supabase, getRecoveryClient } from './supabase-client.bundle.js';

const page = document.body.dataset.page;
const status = document.querySelector('#status');
const form = document.querySelector('#action');
const profile = document.querySelector('#profile');

const say = message => {
    if (status) status.textContent = message;
};

/* D.15 - Premium membership controls */

function installPasswordToggles(form) {
    const eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';

    const eyeOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3l18 18M10.5 10.5a2.1 2.1 0 003 3M9 5.5A12 12 0 0112 5c6.5 0 10 7 10 7a16 16 0 01-3 4M6 6C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 005-1.3"/></svg>';

    form.querySelectorAll('input[type="password"]').forEach(input => {
        if (input.closest('.password-field')) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'password-field';

        input.before(wrapper);
        wrapper.append(input);

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'password-toggle';

        function render(visible) {
            input.type = visible ? 'text' : 'password';

            toggle.innerHTML = visible ? eyeOff : eye;

            toggle.setAttribute(
                'aria-label',
                visible ? 'Hide password' : 'Show password'
            );

            toggle.setAttribute(
                'aria-pressed',
                String(visible)
            );

            toggle.title = visible
                ? 'Hide password'
                : 'Show password';
        }

        render(false);

        toggle.addEventListener('click', () => {
            render(input.type === 'password');
        });

        form.addEventListener('reset', () => {
            render(false);
        });

        form.addEventListener('submit', () => {
            render(false);
        });

        wrapper.append(toggle);
    });
}

function installLivePasswordValidation(form, { registration = true } = {}) {
    const password = form.elements.namedItem('password');
    const confirm = form.elements.namedItem('confirm');

    const button = form.querySelector('button[type="submit"]');
    const firstName = form.elements.namedItem('firstName');
    const lastName = form.elements.namedItem('lastName');
    const email = form.elements.namedItem('email');

    if (!password || !confirm || !button ||
        (registration && (!firstName || !lastName || !email))) {
        throw new Error('Required membership fields are missing.');
    }

    let submitting = false;

    const requirements = [
        ['At least 12 characters', v => v.length >= 12],
        ['Uppercase letter', v => /[A-Z]/.test(v)],
        ['Lowercase letter', v => /[a-z]/.test(v)],
        ['At least one number', v => /[0-9]/.test(v)],
        ['At least one special character',
            v => /[^A-Za-z0-9\s]/.test(v)],
        ['Maximum 72 UTF-8 bytes',
            v => v.length > 0 &&
                new TextEncoder().encode(v).length <= 72]
    ];

    const checklist = document.createElement('ul');
    checklist.className = 'password-requirements';
    checklist.id = 'password-requirements';

    password.setAttribute(
        'aria-describedby',
        checklist.id
    );

    const items = requirements.map(([label, check]) => {
        const li = document.createElement('li');
        checklist.append(li);

        return { li, label, check };
    });

    password.closest('.password-field').after(checklist);

    const match = document.createElement('p');
    match.className = 'password-match';
    match.id = 'password-match';
    match.setAttribute('aria-live', 'polite');

    confirm.setAttribute('aria-describedby', match.id);

    confirm.closest('.password-field').after(match);

    function update() {
        const value = password.value;

        items.forEach(({ li, label, check }) => {
            const valid = check(value);

            li.classList.toggle('is-valid', valid);

            li.textContent = label +
                (valid ? ' - met' : ' - not met');
        });

        const hasConfirm = confirm.value.length > 0;

        const matches = hasConfirm &&
            value === confirm.value;

        match.classList.toggle('is-valid', matches);

        match.classList.toggle(
            'is-invalid',
            hasConfirm && !matches
        );

        match.textContent = !hasConfirm
            ? 'Repeat your password.'
            : matches
                ? 'Passwords match.'
                : 'Passwords do not match.';

        const namesValid = !registration || (
            firstName.value.trim().length > 0 &&
            firstName.value.trim().length <= 100 &&
            lastName.value.trim().length > 0 &&
            lastName.value.trim().length <= 100
        );

        const emailValid = !registration || (
            email.value.trim().length > 0 &&
            email.value.length <= 254 &&
            email.validity.valid
        );

        const passwordValid =
            requirements.every(([, check]) => check(value));

        button.disabled = submitting ||
            form.hidden ||
            !namesValid ||
            !emailValid ||
            !passwordValid ||
            !matches ||
            !form.checkValidity();
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    window.addEventListener('pageshow', update);

    form.addEventListener('reset', () => {
        queueMicrotask(update);
    });

    update();

    return {
        update,
        setSubmitting(value) {
            submitting = value;
            update();
        }
    };
}

async function initialize() {
    // Approved development and production origins.
    const allowedOrigins = new Set([
        'http://127.0.0.1:8080',
        'http://localhost:8080',
        'https://rise.michaeltech.ch'
    ]);

    if (!allowedOrigins.has(location.origin)) {
        say('Membership integration is not yet available.');
        return;
    }

    if (page === 'register' && form) {
        installPasswordToggles(form);
        const validation = installLivePasswordValidation(form);
        const button = form.querySelector('button[type="submit"]');

        validation.update();

        say('');

        form.addEventListener('submit', async event => {
            event.preventDefault();

            validation.update();

            if (button.disabled) return;

            const fields = new FormData(form);

            const firstName = String(
                fields.get('firstName') || ''
            ).trim();

            const lastName = String(
                fields.get('lastName') || ''
            ).trim();

            const email = String(
                fields.get('email') || ''
            ).trim();

            const password = String(
                fields.get('password') || ''
            );

            const confirm = String(
                fields.get('confirm') || ''
            );

            if (
                !firstName || !lastName ||
                firstName.length > 100 ||
                lastName.length > 100
            ) {
                say('Please enter valid first and last names.');
                return;
            }

            if (
                password.length < 12 ||
                new TextEncoder().encode(password).length > 72 ||
                !/[A-Z]/.test(password) ||
                !/[a-z]/.test(password) ||
                !/[0-9]/.test(password) ||
                !/[^A-Za-z0-9\s]/.test(password)
            ) {
                say('Please meet all password requirements.');
                return;
            }

            if (password !== confirm) {
                say('Passwords do not match.');
                return;
            }

            validation.setSubmitting(true);
            say('Creating your account...');

            try {
                const { data, error } =
                    await supabase.auth.signUp({
                        email,
                        password,
                        options: {
                            emailRedirectTo:
                                location.origin + '/verify-email/',
                            data: {
                                first_name: firstName,
                                last_name: lastName
                            }
                        }
                    });

                if (error) {
                    say(
                        'Unable to complete registration. ' +
                        'Check your details or try again later.'
                    );
                    return;
                }

                if (data.session) {
                    await supabase.auth.signOut({
                        scope: 'local'
                    });

                    say(
                        'Email confirmation configuration ' +
                        'requires review.'
                    );
                    return;
                }

                form.reset();
                form.hidden = true;

                say('');

                if (status) status.hidden = true;

                const panel = document.createElement('section');

                panel.className = 'registration-success';
                panel.setAttribute('role', 'status');

                panel.innerHTML = `
                    <svg width="56" height="56"
                         viewBox="0 0 24 24"
                         fill="none"
                         stroke="#54d6a0"
                         stroke-width="1.5"
                         aria-hidden="true">
                        <rect x="2" y="4" width="20"
                              height="16" rx="3"/>
                        <path d="m2 6 10 7L22 6"/>
                    </svg>

                    <h3 tabindex="-1">Check your inbox</h3>

                    <p>
                        If registration is available for your
                        email address, you will receive a
                        confirmation email.
                    </p>

                    <div style="text-align:left;
                                margin:24px 0;
                                padding:16px;
                                background:#0c1b2a;
                                border:1px solid #294052;
                                border-radius:10px;">

                        <p style="color:#54d6a0;
                                  font-weight:bold;">
                            Already have an account?
                        </p>

                        <p>
                            You don't need to register again.
                            Sign in using your existing email
                            address and password.
                        </p>
                    </div>

                    <a href="/login/"
                       class="button primary"
                       style="text-decoration:none;">
                        Sign in to your account
                    </a>

                    <a href="/forgot-password/"
                       class="button"
                       style="border:1px solid #54d6a0;
                              background:transparent;
                              color:#54d6a0;
                              text-decoration:none;">
                        Reset your password
                    </a>

                    <hr style="border:0;
                               border-top:1px solid #294052;
                               margin:24px 0;">

                    <p style="font-weight:bold;">
                        Didn't receive an email?
                    </p>

                    <p style="font-size:13px;color:#aabbd0;">
                        Check your spam folder. If you receive
                        a confirmation link, open it in the
                        same browser you used to register.
                    </p>

                    <p style="color:#54d6a0;font-weight:bold;">
                        Learn. Grow. Rise.
                    </p>
                `;

                form.after(panel);

                const links = form.parentElement.querySelector(':scope > .links');

                if (links) links.hidden = true;

                panel.querySelector('h3').focus();

            } catch {
                say('Connection failed. Please try again.');
            } finally {
                validation.setSubmitting(false);
            }
        });

        return;
    }

    /* D.16 - Secure password recovery request */

    if (page === 'forgot-password' && form) {
        const recovery = getRecoveryClient();
        const email = form.elements.namedItem('email');
        const button = form.querySelector('button[type="submit"]');

        let submitting = false;

        function update() {
            button.disabled =
                submitting ||
                form.hidden ||
                !email.value.trim() ||
                !email.validity.valid ||
                !form.checkValidity();
        }

        form.addEventListener('input', update);
        form.addEventListener('change', update);
        window.addEventListener('pageshow', update);

        update();

        form.addEventListener('submit', async event => {
            event.preventDefault();

            update();

            if (button.disabled) return;

            submitting = true;
            update();

            say('Preparing your recovery request...');

            try {
                const { error } =
                    await recovery.auth.resetPasswordForEmail(
                        email.value.trim(),
                        {
                            redirectTo:
                                location.origin + '/reset-password/'
                        }
                    );

                if (error?.status === 429) {
                    say(
                        'Please wait before requesting another link.'
                    );
                    return;
                }

                if (error) {
                    // Keep account-specific errors private.
                    // Do not disclose whether an account exists.
                }

                form.reset();
                form.hidden = true;

                say('');

                const panel = document.createElement('div');
                panel.className = 'registration-success';

                panel.innerHTML = `
                    <p class="eyebrow">ACCOUNT RECOVERY</p>

                    <h3 tabindex="-1">Check your inbox</h3>

                    <p>
                        If an account exists for your email address,
                        you will receive a secure recovery link.
                    </p>

                    <p>
                        Please check your inbox and spam folder.
                        Open the recovery link in the same browser
                        where you requested it.
                    </p>

                    <p>
                        If no email arrives, wait a few minutes
                        before requesting another link.
                    </p>

                    <a href="/login/" class="button primary">
                        Return to sign in
                    </a>

                    <p class="links">
                        <a href="/forgot-password/">
                            Request another link
                        </a>
                    </p>
                `;

                form.after(panel);

                const links = form.parentElement.querySelector(':scope > .links');

                if (links) links.hidden = true;

                panel.querySelector('h3').focus();

            } catch {
                say(
                    'Connection failed. Please try again.'
                );
            } finally {
                submitting = false;
                update();
            }
        });

        return;
    }

    /* D.16 - Secure password recovery verification */

    if (page === 'reset-password' && form) {
        const recovery = getRecoveryClient();
        const button = form.querySelector(
            'button[type="submit"]'
        );

        form.hidden = true;
        button.disabled = true;



        const params = new URLSearchParams(location.search);
        const fragment = new URLSearchParams(
            location.hash.slice(1)
        );

        const code = params.get('code');
        const flowId = params.get('sb_flow_id');

        const callbackError = [
            'error',
            'error_code',
            'error_description'
        ].some(key =>
            params.has(key) || fragment.has(key)
        );

        // Remove sensitive callback parameters.
        history.replaceState(null, '', location.pathname);

        if (callbackError || !code) {
            say(
                'This recovery link is invalid, expired or ' +
                'already used. Please request a new link.'
            );
            return;
        }

        say('Verifying your secure recovery link...');

        try {
            const { data, error } =
                await recovery.auth.exchangeCodeForSession(
                    code,
                    flowId ? { flowId } : undefined
                );

            if (
                error ||
                !data?.session ||
                !data?.user ||
                data.redirectType !== 'recovery'
            ) {
                if (!error && data?.session) {
                    await recovery.auth.signOut({
                        scope: 'local'
                    });
                }

                say(
                    'Unable to verify your recovery link. ' +
                    'Please request a new link.'
                );
                return;
            }

            const verified = await recovery.auth.getUser();

            if (
                verified.error ||
                verified.data?.user?.id !== data.user.id
            ) {
                await recovery.auth.signOut({
                    scope: 'local'
                });

                say(
                    'Recovery identity could not be verified. ' +
                    'Please request a new link.'
                );
                return;
            }

            installPasswordToggles(form);

            const validation =
                installLivePasswordValidation(form, {
                    registration: false
                });

            const recoveryUserId = data.user.id;
            const recoveryToken = data.session.access_token;

            let submitting = false;
            let invalidated = false;
            let completed = false;

            function invalidateRecovery() {
                invalidated = true;
                form.reset();
                form.hidden = true;
                validation.update();

                say(
                    'Your recovery session is no longer valid. ' +
                    'Please request a new link.'
                );
            }

            recovery.auth.onAuthStateChange((event, session) => {
                if (submitting || completed) return;

                if (
                    event === 'SIGNED_OUT' ||
                    !session ||
                    session.user?.id !== recoveryUserId ||
                    session.access_token !== recoveryToken
                ) {
                    invalidateRecovery();
                }
            });

            form.addEventListener('submit', async event => {
                event.preventDefault();

                validation.update();

                if (
                    submitting ||
                    invalidated ||
                    completed ||
                    button.disabled
                ) return;

                const password =
                    form.elements.namedItem('password').value;

                const confirm =
                    form.elements.namedItem('confirm').value;

                if (password !== confirm) {
                    say('Passwords do not match.');
                    return;
                }

                submitting = true;
                validation.setSubmitting(true);

                say('Securely updating your password...');

                let passwordChanged = false;

                try {
                    const current =
                        await recovery.auth.getSession();

                    const identity =
                        await recovery.auth.getUser();

                    if (
                        current.error ||
                        identity.error ||
                        current.data?.session?.access_token !==
                            recoveryToken ||
                        identity.data?.user?.id !== recoveryUserId
                    ) {
                        invalidateRecovery();
                        return;
                    }

                    const { data: updated, error } =
                        await recovery.auth.updateUser({
                            password
                        });

                    if (error) {
                        console.warn(
                            'Recovery update rejected:',
                            error.code || 'unknown_error',
                            error.status || ''
                        );

                        say(
                            'Password could not be updated. ' +
                            'Please request a new recovery link.'
                        );

                        form.reset();
                        form.hidden = true;
                        invalidated = true;

                        await recovery.auth.signOut({
                            scope: 'local'
                        });

                        return;
                    }

                    passwordChanged = true;
                    completed = true;

                    form.reset();
                    form.hidden = true;

                    if (updated?.user?.id !== recoveryUserId) {
                        say(
                            'Password updated, but identity ' +
                            'verification could not be confirmed.'
                        );
                        return;
                    }

                    const logout =
                        await recovery.auth.signOut({
                            scope: 'global'
                        });

                    if (logout.error) {
                        say(
                            'Password updated, but session revocation ' +
                            'could not be confirmed.'
                        );
                        return;
                    }

                    // Clear an existing membership session only
                    // if it belongs to the recovered account.
                    const membership =
                        await supabase.auth.getSession();

                    if (
                        membership.data?.session?.user?.id ===
                        recoveryUserId
                    ) {
                        const localLogout =
                            await supabase.auth.signOut({
                                scope: 'local'
                            });

                        if (localLogout.error) {
                            say(
                                'Password updated. Please sign out ' +
                                'before signing in again.'
                            );
                            return;
                        }
                    }

                    say('');

                    const links =
                        form.parentElement.querySelector(
                            ':scope > .links'
                        );

                    if (links) links.hidden = true;

                    const panel = document.createElement('div');
                    panel.className = 'registration-success';

                    panel.innerHTML = `
                        <p class="eyebrow">ACCOUNT SECURITY</p>
                        <h3 tabindex="-1">Password updated</h3>
                        <p>Your password has been successfully
                            changed.</p>
                        <p>Please sign in again using your
                            new password.</p>
                        <a href="/login/" class="button primary">
                            Sign in securely
                        </a>
                    `;

                    form.after(panel);
                    panel.querySelector('h3').focus();

                } catch {
                    invalidated = true;
                    form.reset();
                    form.hidden = true;

                    say(
                        passwordChanged
                            ? 'Password updated, but session cleanup ' +
                              'could not be confirmed.'
                            : 'Password update could not be confirmed. ' +
                              'Please request a new recovery link.'
                    );
                } finally {
                    submitting = false;
                    validation.setSubmitting(false);
                }
            });

            form.hidden = false;
            validation.update();

            say(
                'Recovery link verified. ' +
                'Choose your new password.'
            );

        } catch {
            form.hidden = true;
            button.disabled = true;

            say(
                'Recovery verification failed. ' +
                'Please request a new link.'
            );
        }

        return;
    }

    if (page === 'verify-email' && form) {
        const button = form.querySelector('button[type="submit"]');

        const params = new URLSearchParams(location.search);

        const code = params.get('code');

        const callbackError =
            params.has('error') ||
            params.has('error_code') ||
            new URLSearchParams(
                location.hash.slice(1)
            ).has('error');

        // Remove authentication parameters from the address bar.
        history.replaceState(null, '', location.pathname);

        button.disabled = true;

        if (callbackError || !code) {
            say(
                'This confirmation link is invalid, expired ' +
                'or already used. Please try signing in.'
            );
            return;
        }

        say('Your confirmation link is ready.');

        button.disabled = false;

        form.addEventListener('submit', async event => {
            event.preventDefault();

            if (button.disabled) return;

            button.disabled = true;

            say('Verifying your email address...');

            try {
                const { data, error } =
                    await supabase.auth.exchangeCodeForSession(code);

                if (
                    error ||
                    !data.session ||
                    !data.user?.email_confirmed_at
                ) {
                    say(
                        'Unable to complete confirmation. ' +
                        'Please try signing in or request a new link.'
                    );
                    return;
                }

                location.replace('/dashboard/');

            } catch {
                say(
                    'Confirmation could not be completed. ' +
                    'Please try signing in.'
                );
            }
        });

        return;
    }

    if (page === 'login' && form) {
        installPasswordToggles(form);
        const button = form.querySelector('button[type="submit"]');
        button.disabled = false;

        say('Sign in to your RiseEritrea account.');

        form.addEventListener('submit', async event => {
            event.preventDefault();

            if (button.disabled) return;

            button.disabled = true;
            say('Signing in...');

            const fields = new FormData(form);

            try {
                const { data, error } =
                    await supabase.auth.signInWithPassword({
                        email: String(fields.get('email')).trim(),
                        password: String(fields.get('password'))
                    });

                if (error || !data.session || !data.user) {
                    say('Unable to sign in. Check your details.');
                    return;
                }

                form.reset();
                location.replace('/dashboard/');
            } catch {
                say('Connection failed. Please try again.');
            } finally {
                button.disabled = false;
            }
        });

        return;
    }

    if (page === 'dashboard' && profile) {
        profile.hidden = true;
        say('Verifying your account...');

        const logout = document.querySelector('#logout');

        logout.addEventListener('click', async () => {
            logout.disabled = true;

            try {
                const { error } =
                    await supabase.auth.signOut({
                        scope: 'local'
                    });

                if (error) {
                    say('Sign out failed. Please retry.');
                    return;
                }

                profile.hidden = true;
                location.replace('/login/');
            } catch {
                say('Sign out failed. Please retry.');
            } finally {
                logout.disabled = false;
            }
        });

        supabase.auth.onAuthStateChange(event => {
            if (event === 'SIGNED_OUT') {
                profile.hidden = true;
                location.replace('/login/');
            }
        });

        const { data, error } =
            await supabase.auth.getUser();

        if (error || !data.user) {
            say('Please sign in to access your account.');
            return;
        }

        const user = data.user;

        if (!user.email_confirmed_at) {
            say('Please verify your email address.');
            return;
        }

        say('Loading your membership profile...');

        const membership = supabase.schema('rise_membership');

        const [profileResult, roleResult] = await Promise.all([
            membership
                .from('profiles')
                .select('first_name,last_name,preferred_language')
                .eq('user_id', user.id)
                .single(),

            membership
                .from('user_roles')
                .select('role')
                .eq('user_id', user.id)
                .single()
        ]);

        if (
            profileResult.error ||
            roleResult.error ||
            !profileResult.data ||
            !roleResult.data
        ) {
            say('Unable to load your membership. Please retry.');
            return;
        }

        const memberProfile = profileResult.data;
        const memberRole = roleResult.data.role;

        const roleLabels = {
            student: 'Student',
            instructor: 'Instructor',
            admin: 'Administrator'
        };

        if (!Object.hasOwn(roleLabels, memberRole)) {
            say('Unable to verify your membership role.');
            return;
        }

        const names = [
            memberProfile.first_name,
            memberProfile.last_name
        ].filter(value =>
            typeof value === 'string' && value.trim()
        ).map(value => value.trim());

        const currentIdentity = await supabase.auth.getUser();

        if (
            currentIdentity.error ||
            currentIdentity.data.user?.id !== user.id
        ) {
            say('Your session has changed. Please sign in again.');
            return;
        }

        const displayName = names.join(' ') || 'Member';

        document.getElementById('name').textContent =
            displayName;

        document.getElementById('email').textContent =
            user.email || '';

        document.getElementById('verified').textContent =
            'Email verified';

        document.getElementById('role').textContent =
            roleLabels[memberRole];

        const language = document.getElementById(
            'preferred-language'
        );

        if (language) {
            language.textContent =
                memberProfile.preferred_language || 'en';
        }

        const avatar = document.querySelector('.premium-avatar');

        if (avatar) {
            avatar.textContent = names
                .map(value => Array.from(value)[0])
                .join('')
                .toUpperCase() || 'RE';
        }

        profile.hidden = false;
        say('');
    }
}

initialize().catch(() => {
    if (profile) profile.hidden = true;
    say('Unable to initialize membership. Please retry.');
});