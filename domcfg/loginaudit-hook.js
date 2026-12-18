/*!
 * loginaudit-hook.js  v4.3.0  -  generic login-tracking hook for ANY Domino login form
 *
 * WHAT IT DOES
 *   Makes the browser pass through the LoginLanding agent after Domino has
 *   authenticated the user, by rewriting the form's RedirectTo field:
 *       RedirectTo = /loginaudit.nsf/LoginLanding?OpenAgent&next=<original target>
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
 *   <script src="/loginaudit.nsf/loginaudit-hook.js" defer></script>
 *   This file and the agents it calls live in the tracking database loginaudit.nsf
 *   (Anonymous = Reader there, so it loads before sign-in); only the login form
 *   itself is in domcfg.nsf.
 *   Optional attributes on that tag:
 *     data-landing="/loginaudit.nsf/LoginLanding?OpenAgent"   agent URL (default)
 *     data-default-next="/verse"   target when the form has none ("" = server default)
 *     data-field="RedirectTo"      name of the redirect field
 *     data-enable="false"          switch tracking off without removing the tag
 *     data-logout="/loginaudit.nsf/LogoutLanding?OpenAgent"   sign-out agent URL (default)
 *     data-track-logout="false"    leave ?Logout links on the page untouched
 *     data-verify="false"          skip the agent check below (not recommended)
 *   Or define  window.LoginAuditHookConfig = { landingUrl, defaultNext, fieldName, enable,
 *   logoutUrl, trackLogout, verify }  BEFORE the tag.  The same file can also be pasted inline.
 *
 * SIGN-OUT / TIME SPENT
 *   On any page that includes this file, a click on a same-origin link to a Domino
 *   ?Logout URL is sent through the LogoutLanding agent instead:
 *       /loginaudit.nsf/LogoutLanding?OpenAgent&next=<the link's RedirectTo, or />
 *   The agent records the sign-out time (time spent = sign-out - sign-in) and then
 *   performs the normal Domino ?Logout.  Logout buttons that are not plain links
 *   (for example inside an application's own JavaScript) are not seen; those
 *   sessions end by inactivity timeout instead.
 *
 * FAIL-SAFE
 *   Before rewriting anything the hook asks each agent "&probe" (the agent answers
 *   at once and records nothing).  Only when it answers are RedirectTo / sign-out
 *   links changed.  A missing agent (404), an unsigned or failing one (500), a
 *   login form instead of the answer (loginaudit.nsf closed to Anonymous) or no
 *   answer leaves the page exactly as it was, so sign-in and sign-out keep working
 *   untracked instead of ending on an error page.  Results are kept per browser tab.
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

    var LANDING      = opt('landingUrl', 'landing', '/loginaudit.nsf/LoginLanding?OpenAgent');
    var DEFAULT_NEXT = opt('defaultNext', 'default-next', '');
    var FIELD        = opt('fieldName', 'field', 'RedirectTo');
    var ENABLED      = opt('enable', 'enable', 'true') !== 'false';
    var LOGOUT       = opt('logoutUrl', 'logout', '/loginaudit.nsf/LogoutLanding?OpenAgent');
    var TRACK_LOGOUT = ENABLED && opt('trackLogout', 'track-logout', 'true') !== 'false';
    var VERIFY       = opt('verify', 'verify', 'true') !== 'false';

    // ---- agent check ("&probe") ---------------------------------------------
    // state[url]: undefined = not asked, null = asking, true = answered, false = missing
    var state = {};
    function agentOk(url) { return !VERIFY || state[url] === true; }
    function probe(url, then) {
        if (!VERIFY || state[url] !== undefined) { if (then && state[url] !== null) then(); return; }
        var key = 'laAgentOk:' + url, cached = null;
        try { cached = w.sessionStorage.getItem(key); } catch (e) { /* storage blocked */ }
        if (cached === '1' || cached === '0') { state[url] = cached === '1'; if (then) then(); return; }
        if (!w.XMLHttpRequest) { state[url] = false; return; }
        state[url] = null;
        var x = new w.XMLHttpRequest(), finished = false;
        function finish(ok) {
            if (finished) return;
            finished = true;
            state[url] = ok;
            try { w.sessionStorage.setItem(key, ok ? '1' : '0'); } catch (e) { /* ignore */ }
            if (then) then();
        }
        try {
            x.open('GET', url + (url.indexOf('?') >= 0 ? '&' : '?') + 'probe=1', true);
            x.timeout = 4000;
            // Only the agent's own answer {"ok":true,...} counts.  A 404, an error
            // page, or a login form (database not open to Anonymous) leave it off.
            x.onload = function () {
                finish(x.status >= 200 && x.status < 300 && /"ok"\s*:\s*true/.test(x.responseText || ''));
            };
            x.onerror = x.ontimeout = x.onabort = function () { finish(false); };
            x.send();
        } catch (e) { finish(false); }
    }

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
        if (!ENABLED || !agentOk(LANDING) || !f || !isLoginForm(f)) return;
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
    function start() {
        if (!ENABLED) return;
        var i, hasLogin = false;
        for (i = 0; i < d.forms.length; i++) if (isLoginForm(d.forms[i])) hasLogin = true;
        if (hasLogin) probe(LANDING, applyAll);
        if (TRACK_LOGOUT) probe(LOGOUT, null);
    }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
    else start();
    d.addEventListener('submit', function (e) { apply(e.target); }, true);

    // ---- Sign-out links -----------------------------------------------------
    // Returns the LogoutLanding URL for a same-origin ?Logout link, or '' to leave it alone.
    function logoutHref(href) {
        var p = samePath(href);
        if (!p || !/[?&]logout(?:[&=]|$)/i.test(p) || /logoutlanding/i.test(p)) return '';
        var m = /[?&]redirectto=([^&#]*)/i.exec(p), next = '';
        if (m) {
            try { next = samePath(decodeURIComponent(m[1].replace(/\+/g, ' '))); } catch (e) { next = ''; }
        }
        if (!next || isLoginUrl(next)) next = '/';
        return LOGOUT + (LOGOUT.indexOf('?') >= 0 ? '&' : '?') + 'next=' + encodeURIComponent(next);
    }

    function onLogoutClick(e) {
        var a = e.target;
        while (a && a.nodeName !== 'A') a = a.parentNode;
        if (!a || !a.getAttribute('href')) return;
        var u = logoutHref(a.href);
        if (u && agentOk(LOGOUT)) a.href = u;                               // the browser then follows the new href
    }

    if (TRACK_LOGOUT) {
        d.addEventListener('click', onLogoutClick, true);
        d.addEventListener('auxclick', onLogoutClick, true);
    }

    w.LoginAuditHook = {
        version: '4.3.0', wrap: wrap, apply: apply, logoutHref: logoutHref, enabled: ENABLED,
        // true / false once the agents have answered the probe (null while asking)
        status: function () { return { landing: VERIFY ? state[LANDING] : true, logout: VERIFY ? state[LOGOUT] : true }; }
    };
})(window, document);
