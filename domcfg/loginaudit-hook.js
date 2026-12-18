/*!
 * loginaudit-hook.js  v4.1.0  -  generic login-tracking hook for ANY Domino login form
 *
 * WHAT IT DOES
 *   Makes the browser pass through the LoginLanding agent after Domino has
 *   authenticated the user, by rewriting the form's RedirectTo field:
 *       RedirectTo = /domcfg.nsf/LoginLanding?OpenAgent&next=<original target>
 *   The agent records the login (identity from the server session, never from
 *   the browser) and then redirects to <original target>.  The browser sends
 *   NO tracking data; failed logins never reach the agent.
 *
 * WORKS WITH
 *   Any form that posts to a Domino ?Login URL (or contains a password field):
 *   the DOMCFG5.NTF $$LoginUserForm, a pass-thru HTML form, a branded page.
 *   If the form has no RedirectTo field, one is added.
 *
 * INSTALL (one line, at the end of the login form, as Pass-Thru HTML)
 *   <script src="/domcfg.nsf/loginaudit-hook.js" defer></script>
 *   Optional attributes on that tag:
 *     data-landing="/domcfg.nsf/LoginLanding?OpenAgent"   agent URL (default)
 *     data-default-next="/verse"   target when the form has none ("" = server default)
 *     data-field="RedirectTo"      name of the redirect field
 *     data-enable="false"          switch tracking off without removing the tag
 *   Or define  window.LoginAuditHookConfig = { landingUrl, defaultNext, fieldName, enable }
 *   BEFORE the tag.  The same file can also be pasted inline in a <script> block.
 *
 * SECURITY
 *   Only same-origin paths are passed as "next"; the agent validates it again
 *   server-side (open-redirect protection).  Plain ES5, no dependencies.
 */
(function (w, d) {
    'use strict';

    var tag = d.currentScript || null;
    var cfg = w.LoginAuditHookConfig || {};

    function opt(key, attr, dflt) {
        if (cfg[key] !== undefined && cfg[key] !== null) return String(cfg[key]);
        var v = tag && tag.getAttribute('data-' + attr);
        return v !== null && v !== undefined ? v : dflt;
    }

    var LANDING      = opt('landingUrl', 'landing', '/domcfg.nsf/LoginLanding?OpenAgent');
    var DEFAULT_NEXT = opt('defaultNext', 'default-next', '');
    var FIELD        = opt('fieldName', 'field', 'RedirectTo');
    var ENABLED      = opt('enable', 'enable', 'true') !== 'false';

    var parser = d.createElement('a');

    // Same-origin absolute path (+ query) of a URL, or '' if external/invalid.
    function samePath(u) {
        if (!u) return '';
        parser.href = u;
        if (parser.protocol !== w.location.protocol || parser.host !== w.location.host) return '';
        var p = parser.pathname || '/';
        if (p.charAt(0) !== '/') p = '/' + p;            // old IE omits the leading slash
        if (p.charAt(1) === '/' || p.indexOf('\\') >= 0) return '';
        return p + (parser.search || '');
    }

    function isLoginUrl(p) {
        return /[?&](login|logout)(?:[&=]|$)/i.test(p) || /loginlanding|\$\$login/i.test(p);
    }

    // Wraps a target in the landing URL.  Already-wrapped values are returned unchanged.
    function wrap(target) {
        if (target && /loginlanding/i.test(target)) return target;
        var next = samePath(target);
        if (!next || next === '/' || isLoginUrl(next)) next = samePath(DEFAULT_NEXT);
        if (!next) return LANDING;                       // server uses its DEFAULT_NEXT
        return LANDING + (LANDING.indexOf('?') >= 0 ? '&' : '?') + 'next=' + encodeURIComponent(next);
    }

    function queryParam(name) {
        var m = new RegExp('[?&]' + name + '=([^&#]*)', 'i').exec(w.location.search);
        if (!m) return '';
        try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return ''; }
    }

    // Where did the user want to go?  1. the form's own RedirectTo, 2. ?RedirectTo= in the
    // address bar, 3. the address itself (Domino serves the login form AT the protected URL).
    function originalTarget(field) {
        var v = field && field.value;
        if (v && !/^\s*$/.test(v)) return v;
        v = queryParam(FIELD);
        if (v) return v;
        var here = samePath(w.location.href);
        return here && !isLoginUrl(here) ? here : '';
    }

    function isLoginForm(f) {
        var action = f.getAttribute('action') || '';
        if (/[?&]logout/i.test(action)) return false;
        if (/[?&]login(?:[&=]|$)/i.test(action)) return true;
        return !!f.querySelector('input[type="password"]');
    }

    function findField(f) {
        var els = f.elements, i;
        for (i = 0; i < els.length; i++) {
            if (els[i].name && els[i].name.toLowerCase() === FIELD.toLowerCase()) return els[i];
        }
        return null;
    }

    function apply(f) {
        if (!ENABLED || !f || !isLoginForm(f)) return;
        var field = findField(f);
        var target = originalTarget(field);
        if (!field) {
            field = d.createElement('input');
            field.type = 'hidden';
            field.name = FIELD;
            f.appendChild(field);
        }
        field.value = wrap(target);
    }

    function applyAll() {
        for (var i = 0; i < d.forms.length; i++) apply(d.forms[i]);
    }

    // At load (covers forms submitted programmatically) and again on submit
    // (covers forms whose RedirectTo is changed later by other scripts).
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', applyAll);
    else applyAll();
    d.addEventListener('submit', function (e) { apply(e.target); }, true);

    w.LoginAuditHook = { version: '4.1.0', wrap: wrap, apply: apply, enabled: ENABLED };
})(window, document);
