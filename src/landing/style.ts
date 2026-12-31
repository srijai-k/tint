// The look of the landing and sign-in pages: the player's own room, type and
// glass (see lib/theme.ts), for the web.
export const STYLE = String.raw`
.tp{--ink:20,20,22;--glass:255,255,255;--rim:255,255,255;--pill:#1C1C1F;--on:#fff;--g:.3;
position:absolute;inset:0;overflow:hidden;color:rgb(var(--ink));font:400 17px/1.5 Geist_400Regular,system-ui,sans-serif;letter-spacing:-.01em;-webkit-font-smoothing:antialiased}
.tp[data-dark=true]{--ink:242,242,245;--glass:24,24,30;--pill:#F2F2F5;--on:#141416;--g:.34}
.tp *{box-sizing:border-box}
:where(.tp) :where(h1,h2,h3,p,ul,li,button){margin:0;padding:0;font:inherit;letter-spacing:inherit;color:inherit;background:none;border:0;list-style:none;text-align:inherit}
.tp button,.tp a{cursor:pointer;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}
.tp :focus-visible{outline:2px solid rgb(var(--ink));outline-offset:4px}
.tp-light{position:absolute;inset:0;width:100%;height:100%}
.tp-scroll{position:absolute;inset:0;overflow:hidden auto;outline:none;scrollbar-width:none}
.tp-scroll::-webkit-scrollbar{display:none}
.tp h1,.tp h2{font-family:Geist_300Light,system-ui;font-weight:300;letter-spacing:-.045em;line-height:1.02;text-wrap:balance}
.tp h1{font-size:clamp(44px,4.6vw,84px)}
.tp h2{font-size:clamp(38px,4.8vw,84px)}
.tp .soft{color:rgba(var(--ink),.88);text-wrap:pretty}
.tp .m{font-family:Geist_500Medium,system-ui}

/* Glass: what is behind it bends at the rim (glass.ts); a bright edge where the light catches. */
.glass{position:relative;background:linear-gradient(160deg,rgba(var(--glass),calc(var(--g) + .12)),rgba(var(--glass),var(--g)));-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);
box-shadow:0 18px 44px -14px rgba(0,0,0,.28),inset 0 0 0 .5px rgba(255,255,255,.28)}
.glass::after,.tp-lens::after,.tp-drop::after{content:'';position:absolute;inset:0;border-radius:inherit;padding:1.4px;pointer-events:none;
background:linear-gradient(135deg,rgba(255,255,255,.95),rgba(255,255,255,.12) 32%,rgba(255,255,255,.06) 62%,rgba(255,255,255,.75));
-webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.tp[data-dark=true] .glass::after{opacity:.6}

/* Buttons */
.tp-c{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;background:rgba(var(--glass),.34);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3);transition:transform .35s cubic-bezier(.16,1,.3,1),background .25s,color .25s}
.tp[data-dark=true] .tp-c{background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.tp-c:hover{transform:scale(1.07)}.tp-c:active{transform:scale(.94)}
.tp-c.l{width:52px;height:52px}
.tp .tp-c.on{background:var(--pill);color:var(--on)}
.tp-c.play{width:76px;height:76px}
.tp-c[data-act=like].on{background:rgba(var(--glass),.34);color:#d9482f}.tp-c[data-act=like].on path{fill:currentColor}
.tp .tp-open{display:inline-flex;align-items:center;gap:18px;height:84px;padding:0 38px 0 12px;border-radius:42px;background:var(--pill);color:var(--on);font:500 25px/1 Geist_500Medium,system-ui;letter-spacing:-.03em;box-shadow:0 22px 50px -16px rgba(0,0,0,.5);transition:transform .5s cubic-bezier(.16,1,.3,1),opacity .4s}
.tp-open:hover{transform:scale(1.045)}.tp-open:active{transform:scale(.97)}
.tp-open i{position:relative;width:60px;height:60px;border-radius:50%;background-size:cover;flex:none;animation:tp-spin 9s linear infinite}
.tp-open i::after{content:'';position:absolute;inset:23px;border-radius:50%;background:var(--pill)}
@keyframes tp-spin{to{transform:rotate(360deg)}}

/* Top */
.tp-head{position:absolute;inset:0 0 auto;display:flex;align-items:center;justify-content:space-between;padding:22px 32px;pointer-events:none;z-index:3}
.tp-head>*{pointer-events:auto}
.tp-mark{display:flex;align-items:center;gap:10px;height:56px;padding:0 24px 0 16px;border-radius:28px;font:500 21px/1 Geist_500Medium,system-ui;letter-spacing:-.03em}
.tp .tp-head .tp-open{height:64px;font-size:20px;padding:0 28px 0 9px;gap:13px}
.tp-head .tp-open i{width:46px;height:46px}.tp-head .tp-open i::after{inset:18px}
.tp-head .tp-open.hide{opacity:0;transform:translateY(-90px);pointer-events:none;visibility:hidden;transition:transform .5s,opacity .3s,visibility 0s .5s}

/* The player */
.tp-hero{min-height:100%;display:grid;grid-template-columns:minmax(280px,1fr) minmax(360px,440px) minmax(280px,1fr);gap:clamp(32px,4.4vw,84px);align-items:center;padding:96px clamp(32px,4vw,72px) 124px;max-width:1760px;margin:0 auto}
.tp-say p.soft{margin:22px 0 32px;font-size:19px;max-width:25em}
.tp-play{display:flex;flex-direction:column;align-items:center}
.tp-art{width:min(100%,46vh,440px);aspect-ratio:1;border-radius:32px;background-size:cover;box-shadow:0 34px 70px -22px rgba(0,0,0,.5);position:relative;overflow:hidden}
.tp-art b{position:absolute;inset:0;background-size:cover}
.tp-panel,.ts-panel{background:linear-gradient(180deg,rgba(var(--glass),.62),rgba(var(--glass),.3) 46%)}
.tp-panel{width:100%;margin-top:-64px;border-radius:34px;padding:20px 22px 22px}
.tp-title{display:flex;align-items:center;gap:12px}
.tp-title>div{flex:1;min-width:0}
.tp-title h2{font:500 25px/1.25 Geist_500Medium,system-ui;letter-spacing:-.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tp-title p{font-size:16px;color:rgba(var(--ink),.8)}
.tp-track{position:relative;height:28px;margin-top:10px;display:flex;align-items:center;touch-action:none;cursor:pointer;border-radius:8px}
.tp-track span{flex:1;height:5px;border-radius:3px;background:rgba(var(--ink),.2);overflow:hidden}
.tp-track span i{display:block;height:100%;background:rgb(var(--ink));transform-origin:0 50%;transform:scaleX(var(--p,0))}
.tp-track b{position:absolute;left:calc(var(--p,0)*100%);top:7px;margin-left:-7px;width:14px;height:14px;border-radius:50%;background:rgb(var(--ink));transition:transform .2s}
.tp-track:hover b{transform:scale(1.25)}
.tp-times{display:flex;justify-content:space-between;font-size:12.5px;font-variant-numeric:tabular-nums;color:rgba(var(--ink),.8)}
.tp-ctrl{display:flex;align-items:center;justify-content:space-between;margin-top:10px}
.tp-note{margin-top:38px;border-radius:26px;padding:16px 20px 18px;max-width:430px;font-size:15px;line-height:1.45}
.tp-note .r{display:flex;align-items:center;gap:9px;margin-bottom:6px;font-size:16px}
.tp-dot{width:14px;height:14px;border-radius:50%;flex:none;background:radial-gradient(circle at 34% 28%,#fff,var(--c) 58%);box-shadow:0 0 10px var(--c)}
.tp-note small{display:block;margin-top:8px;font-size:12.5px;color:rgba(var(--ink),.84)}

/* Lyrics */
.tp-lyrics{align-self:stretch;position:relative;overflow:hidden;min-height:340px;-webkit-mask:linear-gradient(transparent,#000 22%,#000 72%,transparent);mask:linear-gradient(transparent,#000 22%,#000 72%,transparent);transition:opacity .5s}
.tp-lyrics.off{opacity:0;pointer-events:none}
.tp-lyrics div{position:absolute;inset:0 0 auto;transition:transform .9s cubic-bezier(.16,1,.3,1)}
.tp-lyrics p{padding:11px 0;font:500 clamp(25px,2.2vw,38px)/1.18 Geist_600SemiBold,system-ui;letter-spacing:-.035em;color:rgba(var(--ink),.46);cursor:pointer;transform-origin:0 50%;transition:color .6s,transform .8s cubic-bezier(.16,1,.3,1);transform:scale(.88)}
.tp-lyrics p.now{transform:none}
.tp-lyrics p span{display:inline-block;margin-right:.24em}
.tp-lyrics p.now span{color:transparent;background:linear-gradient(90deg,var(--accent) calc(var(--w,0)*130% - 30%),rgba(var(--ink),.46) calc(var(--w,0)*130%));-webkit-background-clip:text;background-clip:text;transform:translateY(calc(var(--w,0)*-2px))}

/* The bars */
.tp-bar{position:relative;height:68px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;border-radius:34px}
.tp-bar:active{cursor:grabbing}
.tp-bar-glass{position:absolute;inset:0;border-radius:34px}
.tp-bar-row{position:absolute;inset:0 5px;display:flex}
.tp-bar-row button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;font:600 13px/1 Geist_600SemiBold,system-ui;letter-spacing:-.02em;color:rgba(var(--ink),.8);cursor:inherit;border-radius:28px;white-space:nowrap;transition:color .3s}
.tp-bar-row button[aria-pressed=true]{color:rgb(var(--ink))}
.tp-lens{position:absolute;left:0;top:5px;height:58px;border-radius:29px;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.04) 30%,rgba(255,255,255,.02) 72%,rgba(255,255,255,.26));box-shadow:0 calc(3px + var(--lift,0)*12px) calc(10px + var(--lift,0)*22px) -4px rgba(0,0,0,.34),inset 0 0 12px rgba(255,255,255,.3)}
.tp[data-dark=true] .tp-lens{background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,.06) 30%,rgba(255,255,255,.05) 72%,rgba(255,255,255,.16));box-shadow:0 calc(3px + var(--lift,0)*12px) calc(10px + var(--lift,0)*22px) -4px rgba(0,0,0,.5),inset 0 0 12px rgba(255,255,255,.12)}
#tp-moods{position:absolute;bottom:24px;left:50%;width:min(720px,100% - 32px);transform:translateX(-50%);z-index:3}

/* Further down */
.tp-sec{max-width:1440px;margin:0 auto;padding:clamp(90px,15vh,170px) clamp(24px,4vw,72px)}
.tp-sec .soft{font-size:20px;max-width:30em;margin-top:22px}
.tp-paint{display:grid;grid-template-columns:1fr 1.25fr;gap:clamp(40px,7vw,120px);align-items:center}
.tp-pair{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:16px;touch-action:none}
.tp-pair .a,.tp-pair .t{aspect-ratio:1;border-radius:30px;background-size:cover;box-shadow:0 30px 60px -24px rgba(0,0,0,.45);overflow:hidden}
.tp-pair .t{display:grid;grid-template-columns:repeat(4,1fr)}
.tp-pair .t i{transition:background .9s}
.tp-drop{position:absolute;left:0;top:0;width:clamp(110px,11vw,168px);aspect-ratio:1;border-radius:50%;cursor:grab;touch-action:none;background:radial-gradient(circle at 32% 24%,rgba(255,255,255,.4),rgba(255,255,255,.02) 46%);-webkit-backdrop-filter:blur(3px) brightness(1.15);backdrop-filter:blur(3px) brightness(1.15);box-shadow:0 26px 50px -12px rgba(0,0,0,.5),inset 0 0 22px rgba(255,255,255,.3)}
.tp-ask{text-align:center;max-width:860px}
.tp-field{display:flex;align-items:center;gap:14px;height:84px;margin:44px 0 18px;padding:0 14px 0 32px;border-radius:42px;font-size:clamp(18px,1.9vw,25px);letter-spacing:-.025em;text-align:left}
.tp-field p{flex:1;min-width:0;white-space:nowrap;overflow:hidden}
.tp-field p::after{content:'';display:inline-block;width:2px;height:1.1em;margin-left:3px;vertical-align:-.2em;background:var(--accent);animation:tp-blink 1.1s steps(2) infinite}
@keyframes tp-blink{50%{opacity:0}}
.tp-rows{border-radius:34px;padding:10px;text-align:left}
.tp-rows button{display:flex;align-items:center;gap:16px;width:100%;padding:10px 20px 10px 10px;border-radius:25px;transition:background .25s,opacity .5s,transform .7s cubic-bezier(.16,1,.3,1)}
.tp-rows button:hover{background:rgba(var(--glass),.35)}
.tp-rows.wait button{opacity:0;transform:translateY(14px);transition-duration:.25s}
.tp-rows i{width:62px;height:62px;border-radius:16px;background-size:cover;flex:none}
.tp-rows span{flex:1;min-width:0;line-height:1.35}
.tp-rows span b{display:block;font:500 19px/1.3 Geist_500Medium,system-ui;letter-spacing:-.025em}
.tp-rows em{font-style:normal;font-size:15px;text-align:right;color:rgba(var(--ink),.8)}
.tp-app{text-align:center;padding-bottom:140px}
.tp-app .soft{margin-inline:auto}
.tp-win{margin:18px auto 0;max-width:min(1180px,96vh);border-radius:36px;padding:12px}
.tp-win div{position:relative;aspect-ratio:16/9;border-radius:25px;overflow:hidden}
.tp-win img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top;opacity:0;transition:opacity .6s}
.tp-win img.on{opacity:1}
.tp-app .tp-bar{width:min(440px,100%);margin:34px auto 0}
.tp-end{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding-bottom:150px}
.tp-end h2{font-size:clamp(46px,7.4vw,132px)}
.tp-end .tp-open{margin:46px 0 26px}
.tp .tp-end .tp-open{height:108px;border-radius:54px;font-size:34px;padding:0 50px 0 15px;gap:24px}
.tp-end .tp-open i{width:78px;height:78px}.tp-end .tp-open i::after{inset:30px}
.tp-foot{display:flex;gap:26px;flex-wrap:wrap;justify-content:center;margin-top:34px;font-size:15px}
.tp-foot a{text-decoration:underline;text-underline-offset:4px}

/* Arriving */
[data-up]{transition:opacity .9s,translate 1.2s cubic-bezier(.16,1,.3,1);transition-delay:calc(var(--d,0)*90ms)}
[data-up]:not(.in){opacity:0;translate:0 46px}

/* Signing in */
.ts-page{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:100px 20px 40px}
.ts-page .tp-art{width:min(380px,74vw,38vh)}
.ts-panel{width:min(500px,100%);margin-top:-56px;border-radius:40px;padding:44px 30px 28px;text-align:center}
.ts-panel h1{font-size:clamp(38px,3.4vw,52px)}
.ts-panel button.go{display:flex;align-items:center;justify-content:center;width:100%;height:72px;border-radius:36px;font:500 21px/1 Geist_500Medium,system-ui;letter-spacing:-.025em;transition:transform .4s cubic-bezier(.16,1,.3,1),opacity .3s}
.ts-panel .go:hover{transform:scale(1.02)}.ts-panel .go:active{transform:scale(.98)}
.ts-panel .go[disabled]{opacity:.55;cursor:default;transform:none}
.ts-panel .a{margin-top:26px;background:var(--pill);color:var(--on)}
.ts-panel .b{margin-top:10px;background:rgba(var(--glass),.36);box-shadow:inset 0 0 0 1px rgba(255,255,255,.34)}
.tp[data-dark=true] .ts-panel .b{background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.ts-panel .soft{margin-top:18px;font-size:15px}
.ts-err:empty{display:none}
.ts-err{margin-top:16px;font-size:15px;padding:12px 16px;border-radius:18px;background:var(--pill);color:var(--on)}
.ts-page .tp-bar{width:min(380px,100%);height:56px;margin-top:22px}
.ts-page .tp-lens{height:46px}

@media (max-width:1080px){
.tp-hero{grid-template-columns:minmax(0,460px);justify-content:center;gap:44px;padding-top:120px}
.tp-say{text-align:center}.tp-say .soft{margin-inline:auto}
.tp-note{display:none}
.tp-lyrics{height:300px;min-height:0}
.tp-paint{grid-template-columns:1fr}
}
@media (max-width:600px){
.tp-head{padding:14px 16px}.tp-mark{height:50px}
.tp .tp-head .tp-open{height:54px;font-size:18px;padding-right:22px}.tp-head .tp-open i{width:38px;height:38px}.tp-head .tp-open i::after{inset:15px}
.tp-hero{padding-inline:16px;padding-top:104px}
.tp-say .soft,.tp-sec .soft{font-size:17px}
.tp-art{width:min(100%,330px)}
.tp-bar-row button{font-size:11px;letter-spacing:-.035em}
#tp-moods{bottom:max(14px,env(safe-area-inset-bottom))}
.tp-field{height:68px;padding-left:22px;padding-right:9px;margin-top:34px;font-size:17px}
.tp-rows em{display:none}
.tp-win{padding:7px;border-radius:26px}.tp-win div{border-radius:20px}
.tp .tp-end .tp-open{height:88px;font-size:27px;padding-right:38px;gap:18px}.tp-end .tp-open i{width:64px;height:64px}.tp-end .tp-open i::after{inset:25px}
}
/* Short laptop screens */
@media (max-height:760px) and (min-width:601px){
.tp-note{display:none}
.tp-hero{padding-top:84px;padding-bottom:106px}
.tp-art{width:min(100%,45vh)}
.tp-panel{padding:14px 20px 16px}
.tp-c.play{width:62px;height:62px}
.tp-track{margin-top:4px}.tp-ctrl{margin-top:4px}
#tp-moods{bottom:16px}
.ts-page{padding:72px 20px 20px}
.ts-page .tp-art{width:26vh}
.ts-panel{padding:24px 28px 18px;margin-top:-34px}
.ts-panel h1{font-size:36px}
.ts-panel button.go{height:58px;font-size:19px}
.ts-panel .a{margin-top:18px}.ts-panel .soft{margin-top:12px}
.ts-page .tp-bar{margin-top:14px}
.tp-sec{padding-top:96px;padding-bottom:110px}
.tp-sec h2{font-size:52px}.tp-sec .soft{margin-top:12px;font-size:17px}
.tp-field{height:64px;margin:20px 0 12px}
.tp-rows i{width:46px;height:46px;border-radius:12px}.tp-rows button{padding:6px 18px 6px 8px}.tp-rows{padding:8px}
.tp-app .tp-bar{margin-top:18px;height:56px}.tp-app .tp-lens{height:46px}
.tp-win{max-width:76vh;margin-top:12px;padding:8px}
}
@media (prefers-reduced-motion:reduce){.tp *{animation:none!important;transition-duration:.01s!important;transition-delay:0s!important}}
`;
