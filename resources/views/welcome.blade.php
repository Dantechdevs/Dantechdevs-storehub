<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Dantechdevs StoreHub API</title>
    <meta name="description" content="The StoreHub API powers online stores, stock, orders and M-Pesa payments for businesses in Kenya.">
    <style>
        :root { --navy:#172554; --deep:#0F1A3D; --indigo:#4F46E5; --purple:#7C3AED; --ink:#111827; --muted:#4B5563; --line:#E5E7EB; --soft:#EEF2FF; }
        * { box-sizing:border-box; }
        html { scroll-behavior:smooth; }
        body { margin:0; font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; color:var(--ink); background:#F8FAFC; line-height:1.6; }
        a { color:inherit; }
        .wrap { max-width:1120px; margin:0 auto; padding:0 24px; }
        /* top bar */
        .hero { position:relative; overflow:hidden; color:#fff; background:radial-gradient(900px 480px at 85% -10%,rgba(124,58,237,.55),transparent 60%),radial-gradient(700px 420px at 0% 100%,rgba(79,70,229,.45),transparent 60%),linear-gradient(160deg,var(--deep),var(--navy)); }
        .hero::before { content:""; position:absolute; inset:0; background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px); background-size:44px 44px; mask-image:linear-gradient(#000,transparent 85%); }
        nav { position:relative; display:flex; align-items:center; gap:24px; padding:22px 0; }
        .logo { display:flex; align-items:center; gap:12px; font-weight:800; font-size:18px; text-decoration:none; margin-right:auto; }
        .mark { width:38px; height:38px; border-radius:11px; display:grid; place-items:center; background:linear-gradient(135deg,var(--indigo),var(--purple)); }
        nav a.link { color:#C7D2FE; text-decoration:none; font-weight:600; font-size:15px; }
        nav a.link:hover { color:#fff; }
        .cols { position:relative; display:grid; gap:48px; grid-template-columns:1.1fr .9fr; align-items:center; padding:28px 0 88px; }
        .pill { display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.18); border-radius:99px; padding:7px 15px; font-weight:600; font-size:14px; }
        .dot { width:9px; height:9px; border-radius:50%; background:#34D399; box-shadow:0 0 0 4px rgba(52,211,153,.25); }
        h1 { font-size:clamp(32px,4vw,46px); line-height:1.08; margin:22px 0 16px; letter-spacing:-.02em; }
        h1 span { background:linear-gradient(90deg,#A5B4FC,#C4B5FD); -webkit-background-clip:text; background-clip:text; color:transparent; }
        .lead { font-size:17px; color:#C7D2FE; max-width:540px; margin:0 0 28px; }
        .btns { display:flex; flex-wrap:wrap; gap:12px; }
        .btn { display:inline-block; padding:13px 22px; border-radius:11px; font-weight:700; font-size:15px; text-decoration:none; background:linear-gradient(135deg,var(--indigo),var(--purple)); color:#fff; box-shadow:0 10px 24px rgba(79,70,229,.45); }
        .btn:hover { filter:brightness(1.1); }
        .btn.ghost { background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.25); box-shadow:none; }
        /* code window */
        .code { background:#0B1230; border:1px solid rgba(255,255,255,.12); border-radius:16px; box-shadow:0 30px 60px rgba(0,0,0,.35); overflow:hidden; }
        .bar { display:flex; gap:7px; padding:12px 16px; background:rgba(255,255,255,.05); }
        .bar i { width:11px; height:11px; border-radius:50%; background:#475569; }
        pre { margin:0; padding:18px 20px 22px; overflow-x:auto; font:13px/1.75 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; color:#E0E7FF; }
        .c { color:#7C8BB5; } .k { color:#A5B4FC; } .s { color:#6EE7B7; }
        /* sections */
        main { position:relative; margin-top:-56px; padding-bottom:64px; }
        .stats { display:grid; gap:16px; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); }
        .card { background:#fff; border:1px solid var(--line); border-radius:16px; padding:22px; box-shadow:0 12px 32px rgba(23,37,84,.07); }
        .stat b { display:block; font-size:26px; color:var(--navy); }
        .stat span { color:var(--muted); font-size:14px; }
        h2 { font-size:28px; color:var(--navy); margin:56px 0 8px; letter-spacing:-.01em; }
        .sub { color:var(--muted); margin:0 0 24px; max-width:620px; }
        .grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); }
        .icon { width:42px; height:42px; border-radius:12px; display:grid; place-items:center; background:var(--soft); color:var(--indigo); margin-bottom:14px; }
        .card h3 { margin:0 0 6px; font-size:17px; color:var(--navy); }
        .card p { margin:0; color:var(--muted); font-size:14.5px; }
        code { background:var(--soft); color:var(--navy); padding:2px 7px; border-radius:6px; font-size:13px; }
        footer { border-top:1px solid var(--line); background:#fff; text-align:center; color:var(--muted); font-size:14px; padding:28px 24px; }
        .base { display:flex; align-items:center; gap:10px; max-width:540px; margin:0 0 20px; padding:8px 8px 8px 14px; border-radius:11px; background:#0B1230; border:1px solid rgba(255,255,255,.15); }
        .base span { color:#94A3B8; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.05em; white-space:nowrap; }
        .base code { flex:1; min-width:0; overflow-x:auto; white-space:nowrap; background:none; color:#E0E7FF; padding:0; }
        .base button { border:0; border-radius:8px; padding:7px 13px; font:700 13px/1 inherit; cursor:pointer; background:var(--indigo); color:#fff; }
        .tools { display:flex; flex-wrap:wrap; align-items:center; gap:14px; margin-bottom:14px; }
        .tools input { flex:1; max-width:460px; min-width:220px; padding:12px 15px; border:1px solid var(--line); border-radius:11px; font:inherit; background:#fff; }
        .tools input:focus, .btn:focus-visible, summary:focus-visible, .base button:focus-visible { outline:3px solid #A5B4FC; outline-offset:2px; }
        #found { color:var(--muted); font-size:14px; }
        #groups { display:grid; gap:10px; }
        .group { padding:0; overflow:hidden; box-shadow:0 6px 18px rgba(23,37,84,.05); }
        .group summary { display:flex; align-items:center; gap:10px; padding:14px 20px; cursor:pointer; color:var(--navy); list-style:none; }
        .group summary::-webkit-details-marker { display:none; }
        .group summary::after { content:"+"; margin-left:auto; font-size:20px; color:var(--indigo); }
        .group[open] summary::after { content:"\2212"; }
        .group summary span { background:var(--soft); color:var(--indigo); border-radius:99px; padding:0 9px; font-size:12.5px; font-weight:700; }
        .group ul { list-style:none; margin:0; padding:0; }
        .group li { display:flex; flex-wrap:wrap; align-items:center; gap:10px; padding:10px 20px; border-top:1px solid var(--line); font-size:14px; }
        .group li code { overflow-wrap:anywhere; }
        .verb { width:62px; text-align:center; border-radius:6px; font-size:11.5px; font-weight:800; padding:2px 0; }
        .get { background:#DCFCE7; color:#166534; } .post { background:#DBEAFE; color:#1E40AF; } .put, .patch { background:#FEF3C7; color:#92400E; } .delete { background:#FEE2E2; color:#991B1B; }
        .what { color:var(--muted); }
        .open { margin-left:auto; border:1px solid var(--line); border-radius:99px; padding:0 9px; font-size:12px; color:var(--muted); }
        [hidden] { display:none !important; }
        @media (max-width:860px) { .cols { grid-template-columns:minmax(0,1fr); } nav a.link.hide { display:none; } }
    </style>
</head>
<body>
@php
    $app = config('storehub.frontend_url');
    // The endpoint list comes from the contract, so it cannot fall behind it.
    $spec = json_decode((string) @file_get_contents(base_path('docs/openapi.json')), true) ?: [];
    // Whether a login is needed is read from the real routes.
    $open = [];
    foreach (app('router')->getRoutes() as $route) {
        $guarded = collect($route->gatherMiddleware())->contains(fn ($m) => is_string($m) && str_starts_with($m, 'auth'));
        foreach ($route->methods() as $verb) {
            $open[$verb.' '.preg_replace('/\{[^}]+\}/', '{}', $route->uri())] = ! $guarded;
        }
    }
    $groups = [];
    $total = 0;
    foreach ($spec['paths'] ?? [] as $path => $operations) {
        foreach ($operations as $method => $op) {
            if (! in_array($method, ['get', 'post', 'put', 'patch', 'delete'], true)) continue;
            $key = strtoupper($method).' api/v1'.preg_replace('/\{[^}]+\}/', '{}', $path);
            $groups[explode('/', ltrim($path, '/'))[0]][] = ['method' => strtoupper($method), 'path' => $path, 'summary' => $op['summary'] ?? '', 'public' => $open[$key] ?? false];
            $total++;
        }
    }
    ksort($groups);
@endphp
<header class="hero">
    <div class="wrap">
        <nav aria-label="Main">
            <a class="logo" href="/">
                <span class="mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></span>
                Dantechdevs StoreHub
            </a>
            <a class="link hide" href="#features">Features</a>
            <a class="link hide" href="#endpoints">Endpoints</a>
            <a class="link" href="/openapi.json">API contract</a>
        </nav>
        <div class="cols">
            <div>
                <span class="pill"><span class="dot"></span> API is running</span>
                <h1>The StoreHub API.<br><span>Your Growth, connected.</span></h1>
                <p class="lead">Accounts, products, stock, orders and M-Pesa payments for businesses in Kenya, served from one secure API. Your apps connect to it; there is nothing to log in to on this page.</p>
                <div class="base"><span>Base URL</span><code id="base">{{ url('/api/v1') }}</code><button type="button" id="copy">Copy</button></div>
                <div class="btns">
                    <a class="btn" href="/openapi.json">Read the API contract</a>
                    @if($app)<a class="btn ghost" href="{{ $app }}">Open the StoreHub app</a>@endif
                </div>
            </div>
            <div class="code" aria-label="Example request">
                <div class="bar"><i></i><i></i><i></i></div>
<pre><span class="c"># Sign in, then call your business data</span>
<span class="k">POST</span> /api/v1/auth/login

<span class="k">GET</span> /api/v1/products
<span class="k">Authorization:</span> <span class="s">Bearer &lt;token&gt;</span>
<span class="k">X-Business-ID:</span> <span class="s">1</span>

<span class="c">{ "data": [ ... ], "total": 84 }</span></pre>
            </div>
        </div>
    </div>
</header>
<main>
    <div class="wrap">
        <div class="stats">
            <div class="card stat"><b>Multi-business</b><span>Every shop's data kept separate</span></div>
            <div class="card stat"><b>M-Pesa</b><span>STK Push with verified callbacks</span></div>
            <div class="card stat"><b>/api/v1</b><span>Versioned and documented</span></div>
            <div class="card stat"><b>KES</b><span>Kenya first, built for Africa</span></div>
        </div>

        <h2 id="features">Everything behind your store</h2>
        <p class="sub">One backend for the shop owner's dashboard and the customer's storefront.</p>
        <div class="grid">
            <div class="card"><div class="icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.3 9 5.2"/><path d="M21 8v8a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z"/></svg></div><h3>Products and stock</h3><p>Every stock movement is recorded, and stock can never go below zero.</p></div>
            <div class="card"><div class="icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/></svg></div><h3>Orders and customers</h3><p>Safe checkout: a repeated request never creates a second order.</p></div>
            <div class="card"><div class="icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></svg></div><h3>M-Pesa payments</h3><p>STK Push, with every payment confirmed with Safaricom before an order is marked paid.</p></div>
            <div class="card"><div class="icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg></div><h3>Subscriptions</h3><p>14-day free trial, then monthly billing after use, with a grace period.</p></div>
        </div>

        <h2 id="endpoints">Endpoints</h2>
        <p class="sub">{{ $total }} requests under <code>/api/v1</code>, read from the API contract. Open a group or search.</p>
        <div class="tools">
            <input id="q" type="search" placeholder="Search, e.g. orders, mpesa, salon" aria-label="Search endpoints" autocomplete="off">
            <span id="found" aria-live="polite"></span>
        </div>
        <div id="groups">
            @foreach($groups as $name => $rows)
                <details class="card group">
                    <summary><b>{{ Str::headline($name) }}</b><span>{{ count($rows) }}</span></summary>
                    <ul>
                        @foreach($rows as $r)
                            <li data-find="{{ Str::lower($name.' '.$r['method'].' '.$r['path'].' '.$r['summary']) }}">
                                <span class="verb {{ Str::lower($r['method']) }}">{{ $r['method'] }}</span>
                                <code>{{ $r['path'] }}</code>
                                <span class="what">{{ $r['summary'] }}</span>
                                @if($r['public'])<span class="open">No login</span>@endif
                            </li>
                        @endforeach
                    </ul>
                </details>
            @endforeach
        </div>
        <p id="none" class="sub" hidden>No endpoint matches that search.</p>
    </div>
</main>
<footer>&copy; {{ date('Y') }} Dantechdevs Developers &middot; Your Business. Your Online Store. Your Growth.</footer>
<script>
(function () {
    var q = document.getElementById('q'), found = document.getElementById('found'), none = document.getElementById('none');
    q.addEventListener('input', function () {
        var term = q.value.trim().toLowerCase(), total = 0;
        document.querySelectorAll('.group').forEach(function (group) {
            var shown = 0;
            group.querySelectorAll('li').forEach(function (row) {
                row.hidden = term !== '' && row.dataset.find.indexOf(term) === -1;
                if (!row.hidden) shown++;
            });
            group.hidden = shown === 0;
            group.open = term !== '' && shown > 0;
            total += shown;
        });
        found.textContent = term ? total + ' found' : '';
        none.hidden = total > 0;
    });
    var copy = document.getElementById('copy');
    copy.addEventListener('click', function () {
        if (!navigator.clipboard) { copy.textContent = 'Select and copy'; return; }
        navigator.clipboard.writeText(document.getElementById('base').textContent).then(function () {
            copy.textContent = 'Copied';
            setTimeout(function () { copy.textContent = 'Copy'; }, 1500);
        });
    });
})();
</script>
</body>
</html>
