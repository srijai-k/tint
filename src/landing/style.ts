// Styles for the landing page. `Nu` is N units of --u, which grows with the
// window, so the whole layout scales together like a printed sheet.
// Everything is under .tl so nothing leaks into the app.

const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .35 -.05'/></filter><rect width='200' height='200' filter='url(%23g)'/></svg>")`;
const TORN = (y: number) =>
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='4' viewBox='0 0 120 4'><path fill='white' d='${y ? 'M0 0H120V2.4L112 3.6 104 2 95 3.2 86 1.8 78 3.6 66 2.4 58 3.4 47 1.9 38 3.3 27 2.2 18 3.7 9 2 0 2.4Z' : 'M0 4H120V1.6L111 .5 102 2 93 .9 83 2.2 74 .4 63 1.7 55 .7 44 2.1 35 .6 25 1.9 15 .4 7 2 0 1.6Z'}'/></svg>")`;

const css = String.raw`
.tl{--u:min(15px,2.48756vw);--gut:1.3u;--pad:1.4u;position:fixed;inset:0;z-index:1000;background:#000;color:#fff;font-family:InterTight_600SemiBold,'Helvetica Neue',Arial,sans-serif;font-weight:400;font-size:1.7u;line-height:1.8u;letter-spacing:-.02em;overflow:hidden;-webkit-font-smoothing:antialiased}
:where(.tl) *,:where(.tl) *:before,:where(.tl) *:after{box-sizing:border-box}
:where(.tl) :where(p,h1,h2,h3,ul,li){margin:0;padding:0;font:inherit;letter-spacing:inherit;list-style:none}
:where(.tl) :where(button){all:unset;box-sizing:border-box;cursor:pointer}
:where(.tl) :where(a){color:inherit;text-decoration:none}
.tl :focus-visible{outline:1px solid #fff;outline-offset:4px}
.tl-scroll:focus-visible{outline:none}
.tl ::selection{background:#fff;color:#000}
.tl-defs{position:absolute;width:0;height:0}
.tl .sm{text-transform:uppercase}
.tl.print .sm{filter:url(#tl-sm)}
.tl.print .md{filter:url(#tl-md)}
.tl .tl-p{visibility:hidden}
.tl-loader{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding-bottom:2.3u;font-size:1.2u;font-variant-numeric:tabular-nums;pointer-events:none}
.tl-light{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.tl-scroll{position:absolute;inset:0;overflow:hidden auto;overscroll-behavior:none;scrollbar-width:none;opacity:0}
.tl-scroll::-webkit-scrollbar{display:none}
.tl-page{position:relative}
.tl-shade{position:absolute;inset:0;background:#000;opacity:0;visibility:hidden;pointer-events:none;z-index:5}

.tl-link{position:relative;isolation:isolate;display:inline-block;width:fit-content;white-space:nowrap}
.tl-tape{position:absolute;inset:-.1em -.18em;pointer-events:none;mix-blend-mode:difference}
.tl-tape i{position:absolute;inset:0;background:#f4f4f4;clip-path:inset(0 100% 0 0);-webkit-mask:TORN0 0 0/120px 4px repeat-x,linear-gradient(#fff,#fff) 50%/100% calc(100% - 7px) no-repeat,TORN1 0 100%/120px 4px repeat-x;mask:TORN0 0 0/120px 4px repeat-x,linear-gradient(#fff,#fff) 50%/100% calc(100% - 7px) no-repeat,TORN1 0 100%/120px 4px repeat-x}
.tl-tape i:after{content:'';position:absolute;inset:0;background:GRAIN}

.tl-open{position:absolute;right:1.4u;bottom:1.8u;z-index:20;visibility:hidden;padding:1.1u 1.7u 1.15u;font-family:InterTight_700Bold,Arial,sans-serif;font-size:2.9u;line-height:3u;letter-spacing:-.035em;text-transform:uppercase;white-space:nowrap}
.tl .tl-open{color:#050607}
.tl-open i{position:absolute;inset:0;-webkit-mask:TORN0 0 0/120px 4px repeat-x,linear-gradient(#fff,#fff) 50%/100% calc(100% - 7px) no-repeat,TORN1 0 100%/120px 4px repeat-x;mask:TORN0 0 0/120px 4px repeat-x,linear-gradient(#fff,#fff) 50%/100% calc(100% - 7px) no-repeat,TORN1 0 100%/120px 4px repeat-x}
.tl-open .paper{background:#f6f6f3}
.tl-open i:after{content:'';position:absolute;inset:0;background:GRAIN;opacity:.35}
.tl-open .ink{background:var(--ink,#ff5a3c);clip-path:inset(0 100% 0 0)}
.tl-open .w{position:relative;display:block;height:3u;overflow:hidden}
.tl-open .w span{display:block}
.tl-hero{position:relative;height:100svh;padding:2u 1.4u;overflow:clip}
.tl-hero-in{position:relative;height:100%;display:flex;align-items:center}
.tl-hero-head{position:absolute;inset:0}
.tl-logo svg{display:block;width:100%;height:auto}
.tl-hero-head .tl-logo{position:absolute;bottom:0;left:-1u;width:7.2u;opacity:0}
.tl-hero-name{display:none}
.tl-hero-infos{position:absolute;top:2u;left:0;width:80%;display:flex;flex-direction:column;gap:2u}
.tl-title{width:100%;font-family:InterTight_700Bold,Arial,sans-serif;font-size:15vw;line-height:.86;letter-spacing:-.045em;white-space:nowrap;opacity:0}
.tl-title>span{display:block;width:max-content;transform-origin:0 50%}
.tl-title .c{display:inline-block;position:relative;will-change:transform}
.tl-hero-foot{display:none}

.tl-about{position:relative;padding:0 1.4u;border-top:2px solid #d3d3d340}
.tl-about-top{display:flex;flex-direction:row-reverse;justify-content:space-between;padding:2u 0 17u}
.tl-about-top .s{display:none}
.tl-headline,.tl-big,.tl-ask,.tl-go{font-size:3.4u;line-height:3.6u;letter-spacing:-.022em}
.tl-reel{display:flex;flex-direction:column;padding:5u 0 17u}
.tl-reel-box{position:relative;display:block;width:100%;aspect-ratio:16/9;margin-top:2u}
.tl-cta{position:absolute;top:50%;left:50%;translate:-50% -50%;width:10em;padding:.96u 0;font-size:2.04u;line-height:2.16u;color:#000;background:#fff;border-radius:.48u;mix-blend-mode:screen;white-space:nowrap;overflow:hidden;pointer-events:none}
.tl-cta>span{display:flex;width:max-content;animation:tl-run 9s linear infinite}
.tl-cta b{font-weight:400;padding-right:1.2em}
@keyframes tl-run{to{transform:translateX(-50%)}}
.tl-details{position:relative}
.tl-details>.tl-shade{inset:0 -1.4u}
.tl-focus{display:flex;flex-wrap:wrap;justify-content:space-between;padding-bottom:10u}
.tl-focus-p{width:100%;padding-top:4u;display:flex;flex-direction:column;gap:2.2u;font-size:2u;line-height:2.2u}
.tl .tl-focus-p .sm,.tl .tl-counts li .sm{text-transform:none}
.tl-counts{padding-bottom:20u;display:flex;flex-direction:column;gap:3u}
.tl-counts ul{display:flex;flex-direction:column;gap:.5u;font-size:2u;line-height:2.2u}
.tl-counts li{display:flex;justify-content:space-between}

.tl-cases{position:relative;z-index:2;background:#000}
.tl-case{position:relative;height:100svh;overflow:clip}
.tl-case-img{position:absolute;inset:-2px 0;will-change:transform}
.tl-case-img canvas{width:100%;height:100%;object-fit:cover;display:block}
.tl-case:after{content:'';position:absolute;inset:auto 0 0;height:30%;background:linear-gradient(transparent,#0009);pointer-events:none}
.tl-case-name{position:absolute;top:2u;left:1.4u;font-family:InterTight_700Bold,Arial,sans-serif;font-size:6u;line-height:1;letter-spacing:-.03em;text-transform:uppercase;pointer-events:none;z-index:3}
.tl.print .tl-case-name .c{filter:url(#tl-lg)}
.tl .c{display:inline-block}
.tl-title,.tl-case-name,.tl-moods li{font-kerning:none}
.tl .l-mask{padding-bottom:.16em;margin-bottom:-.16em}
.tl.print .tl-title.foot .c{filter:url(#tl-lg)}
.tl-thumbs{position:absolute;z-index:6;top:50%;left:1.4u;right:1.4u;height:24u;margin-top:-12u;display:flex;gap:9px;overflow:auto hidden;scroll-snap-type:x mandatory;scrollbar-width:none}
.tl-thumbs::-webkit-scrollbar{display:none}
.tl-thumb{flex:none;height:100%;aspect-ratio:4/3;border:1.24px solid transparent;transition:border-color .1s;scroll-snap-align:center;overflow:hidden}
.tl-thumb i,.tl-view i{display:block;width:100%;height:100%;background-repeat:no-repeat;background-color:#111}
.tl-view{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:0}
.tl-view i{width:auto;height:84%;aspect-ratio:4/3;filter:blur(4px);transition:filter .3s cubic-bezier(.215,.61,.355,1)}
.tl-view.on{opacity:1}
.tl-view.sharp i{filter:blur(0)}
.tl-infos{position:absolute;z-index:3;left:1.4u;right:1.4u;bottom:2u;display:flex;flex-direction:column;gap:.25u;font-size:1.2u;line-height:1.7u;text-transform:uppercase}
.tl-infos p{display:flex;justify-content:space-between}
.tl-infos span{color:#ffffffa6;margin-right:.5u}
.tl-infos .tl-tape{margin:0}
.tl-infos .open{margin-top:.6u;font-size:1.7u}

.tl-moods{position:relative}
.tl-moods-in{position:relative;display:flex;flex-direction:column;min-height:100svh}
.tl-moods-top{display:grid;grid-template-columns:1fr auto;padding:2u 1.4u 12u;gap:3u 0}
.tl-moods-top .c{grid-area:1/2}
.tl-moods-top .b{grid-column:1/-1}
.tl-moods ul{margin-block:auto;padding-bottom:12u;display:flex;flex-direction:column;align-items:center}
.tl-moods li{font-family:InterTight_700Bold,Arial,sans-serif;font-size:6u;line-height:1;letter-spacing:-.03em;text-transform:uppercase;white-space:nowrap;perspective:4em;user-select:none}
.tl.print .tl-moods li{filter:url(#tl-lg)}
.tl-mood{display:block;transition:color .5s cubic-bezier(.165,.84,.44,1)}
.tl-mood .c{transform-origin:50% 100%}

.tl-team{position:relative;background:#0b0b0b}
.tl-team-in{position:relative;overflow:hidden;padding:2.3u 1.4u 8u}
.tl-discs{position:absolute;inset:0;display:flex;opacity:.5}
.tl-disc{position:relative;flex:1}
.tl-disc>div{position:absolute;pointer-events:none;inset:-20% -46%;mix-blend-mode:lighten;transition:opacity .6s,filter .6s}
.tl-disc>div{-webkit-mask:linear-gradient(90deg,transparent,#000 34% 66%,transparent);mask:linear-gradient(90deg,transparent,#000 34% 66%,transparent)}
.tl-disc canvas{width:100%;height:100%;object-fit:cover;display:block}
.tl-team-text{position:relative;z-index:2;pointer-events:none}
.tl-team-top{display:flex;justify-content:space-between;padding-bottom:4.4u}
.tl-team-top .b{display:none}
.tl-tag{display:none}
.tl-sources{position:relative;z-index:2;display:flex;flex-direction:column;gap:5u;padding-top:22u;text-transform:uppercase}
.tl-sources li{display:flex;flex-direction:column;width:70%}
.tl-sources li:nth-child(2){margin-left:auto}
.tl-sources b{font-weight:400;font-size:3.4u;line-height:3.6u}

.tl-foot{position:relative;z-index:3;background:#000;min-height:100svh;padding:2u 1.4u 0;display:flex;flex-direction:column}
.tl-foot-top{display:flex;justify-content:space-between;padding-bottom:4u}
.tl-foot-top .a{order:2}.tl-foot-top .c{display:none}
.tl-ask{padding-bottom:4u}
.tl-go{padding-bottom:17u}
.tl-go .k{display:none}
.tl-go .tl-link{border-bottom:2.4px solid #fff}
.tl-foot hr{width:100%;height:1px;border:0;background:#555;margin:0 0 7u}
.tl-foot-nav{display:grid;grid-template-columns:1fr 1fr;line-height:2.2u}
.tl-foot-nav .tl-logo{display:none}
.tl-foot-nav nav{display:flex;flex-direction:column}
.tl-title.foot{margin:12u 0 4u}
.tl-credits{margin-top:auto;padding:2u 0 1.4u;display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4u 2u}

.tl-show{position:absolute;inset:0;z-index:60;background:#000;display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;container-type:size}
.tl-show.on{pointer-events:auto}
.tl-show:focus{outline:none}
.tl-show canvas{width:min(90cqw,90cqh*16/9);aspect-ratio:16/9;opacity:0}
.tl-ctrl{position:absolute;inset:0;background:#0006;opacity:0;transition:opacity .3s;font-size:1.3u;text-transform:uppercase}
.tl-show.on:not(.idle) .tl-ctrl,.tl-ctrl:focus-within{opacity:1}
.tl-show.idle{cursor:none}
.tl-ctrl .back{position:absolute;bottom:9.3u;left:50%;transform:translateX(-50%);padding:1.4u 1.2u}
.tl-ctrl .bar{position:absolute;left:1.2u;right:1.2u;bottom:2.8u;height:4.8u;display:flex;align-items:center;gap:1.6u;font-size:1.6u;font-variant-numeric:tabular-nums}
.tl-ctrl .track{flex:1;height:2.4u;display:flex;align-items:center;cursor:pointer;touch-action:none}
.tl-ctrl .track i{flex:1;height:1px;background:#ffffff4d;position:relative;transition:transform .2s ease-out}
.tl-ctrl .track:hover i{transform:scaleY(3)}
.tl-ctrl .track b{position:absolute;inset:-.5px 0;height:2px;background:#fff;transform:scaleX(0);transform-origin:0}
.tl-ctrl .play{position:absolute;bottom:2.8u;left:50%;width:4.8u;height:4.8u;margin-left:-2.4u;background:#fff;color:#000;display:flex;align-items:center;justify-content:center}
.tl-ctrl .play svg{width:1.4u;height:1.6u}

@media (max-width:1023px){.tl.print .md{filter:url(#tl-sm)}.tl.print .tl-case-name .c,.tl.print .tl-moods li,.tl.print .tl-title.foot .c{filter:url(#tl-md)}}
@media (min-width:768px){.tl{--u:1.42857vw}}
@media (min-width:1024px){
.tl{--u:.666667vw;--gut:1u}
.tl-open{top:1.6u;bottom:auto;right:1.6u;padding:1.5u 2.4u 1.6u;font-size:4.2u;line-height:4.2u}
.tl-open .w{height:4.2u}
.tl-hero{padding:0 2u 2u}
.tl-hero-head,.tl-about-top,.tl-reel,.tl-focus,.tl-counts,.tl-moods-top,.tl-team-top,.tl-foot-top,.tl-ask,.tl-go,.tl-foot-nav,.tl-credits{display:grid;grid-template-columns:repeat(12,1fr);column-gap:1u}
.tl-hero-head{inset:2u 0 auto}
.tl-hero-head .tl-logo{position:static;width:9u;margin:-.6u 0 0 -1.6u}
.tl-hero-name{display:block;grid-column:3/span 3}
.tl-hero-infos{position:static;grid-column:7/span 2;width:calc(100% + 7u)}
.tl-hero-foot{display:flex;justify-content:space-between;position:absolute;left:0;right:0;bottom:0}
.tl-about{padding:0 2u}
.tl-about-top{padding-bottom:20u}
.tl-about-top .i{grid-column:1}.tl-about-top .w{grid-column:4/span 2}.tl-about-top .s{display:block;grid-column:8/span 2}
.tl-headline,.tl-big,.tl-ask,.tl-go{font-size:6.5u;line-height:6u;letter-spacing:-.028em}
.tl-headline{width:140u}
.tl-reel{padding:7u 0}
.tl-reel-text{grid-column:1/span 3;position:sticky;top:1.5u;height:fit-content}
.tl-reel-box{grid-column:4/span 9;margin:0}
.tl-details-in{display:flex;flex-direction:column;justify-content:space-between;min-height:100svh}
.tl-details>.tl-shade{inset:0 -2u}
.tl-focus .i{grid-column:span 3}.tl-focus .l{grid-column:span 3}
.tl-focus-p{grid-column:7/span 4;width:calc(100% + 2u);padding:0}
.tl-counts .l{grid-column:4/span 2}.tl-counts ul{grid-column:7/span 4}
.tl-case-name{top:1.5u;left:1.6u;font-size:21.5u}
.tl-thumbs{height:8.4u;margin-top:-4.2u;justify-content:center;gap:1.1u;overflow:visible}
.tl-thumbs.hov .tl-thumb{border-color:#ffffff4d}
.tl-thumbs.hov .tl-thumb i{opacity:0}
.tl-infos{left:2u;right:2u;flex-direction:row;gap:5u}
.tl-infos p{display:block}
.tl-infos .open{position:absolute;right:0;bottom:0;margin:0}
.tl-moods-top{padding:2u 2u 5u}
.tl-moods-top .a{grid-column:1/span 2}.tl-moods-top .b{grid-area:1/5/auto/span 3}.tl-moods-top .c{grid-area:1/12;text-align:right}
.tl-moods ul{padding-bottom:9u}
.tl-moods li{font-size:21.5u;line-height:17.5u}
.tl-team-in{height:125u;min-height:100svh;padding:2u 2u 0}
.tl-discs{opacity:1}
.tl-discs.hov .tl-disc:not(.on)>div{opacity:.45;filter:brightness(.6)}
.tl-team-top{padding-bottom:3u}
.tl-team-top .a{grid-column:1}.tl-team-top .b{display:block;grid-column:6/span 2}.tl-team-top .c{grid-column:11/-1;text-align:right}
.tl-big{width:140u}
.tl-sources{display:none}
.tl-tag{display:block;position:absolute;z-index:4;top:0;left:0;pointer-events:none;opacity:0;white-space:nowrap}
.tl-tag p{overflow:hidden}
.tl-tag p:nth-child(odd){padding-left:7.6u}
.tl-tag p:nth-child(3),.tl-tag p:nth-child(5){margin-top:1.1u}
.tl-tag span{display:block}
.tl-foot{padding:2u 2u 0}
.tl-foot-top{padding-bottom:4.5u}
.tl-foot-top .a{order:0;grid-column:1}.tl-foot-top .b{grid-column:5/span 2}.tl-foot-top .c{display:block;grid-column:12;text-align:right}
.tl-ask{padding-bottom:7u}.tl-ask p{grid-column:5/-1}
.tl-go{padding-bottom:14u}.tl-go .k{display:block;grid-column:1/span 2}.tl-go .v{grid-column:5/-1}
.tl-go .tl-link{border:0}
.tl-foot-nav .tl-logo{display:block;width:6.6u;margin:-.6u 0 0 -1.2u;grid-column:1}
.tl-foot-nav .n1{grid-column:5/span 2}.tl-foot-nav .n2{grid-column:8/span 2}
.tl-title.foot{margin:22u 0 7u}
.tl-credits{padding:0 0 1u}
.tl-credits .a{grid-column:1/span 4}.tl-credits .c{grid-column:5/span 4}.tl-credits .d{grid-column:11/-1;justify-self:end}
}
@media (hover:hover) and (pointer:fine){
.tl-cta{clip-path:inset(50% round .48u);transition:clip-path .25s cubic-bezier(.165,.84,.44,1)}
.tl-cta>span{animation-play-state:paused}
.tl-reel-box:hover .tl-cta,.tl-reel-box:focus-visible .tl-cta{clip-path:inset(0 round .48u);transition-duration:.5s}
.tl-reel-box:hover .tl-cta>span{animation-play-state:running}
}
@media (prefers-reduced-motion:reduce){.tl-cta>span{animation:none}}
`;

export const STYLE = css
  .replace(/(-?\d*\.?\d+)u(?![a-z\d-])/g, 'calc($1*var(--u))')
  .replaceAll('GRAIN', GRAIN)
  .replaceAll('TORN0', TORN(0))
  .replaceAll('TORN1', TORN(1));
