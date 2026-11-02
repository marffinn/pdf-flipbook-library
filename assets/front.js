(function(){
'use strict';
var activeModal=null, activeFlip=null, loadingPromise=null, loadToken=0;
function $(root,sel){return root.querySelector(sel);}
function setVisible(el,show){if(el){el.hidden=!show;el.classList.toggle('is-hidden',!show);}}
function bytesLabel(bytes){if(bytes<1024*1024)return (bytes/1024).toFixed(0)+' KB';return (bytes/(1024*1024)).toFixed(1)+' MB';}
function progressUI(modal){
    var el=$(modal,'.pfl-reader-loading');
    return {
        el:el, title:$(el,'.pfl-loading-title'), detail:$(el,'.pfl-loading-detail'), phase:$(el,'.pfl-loading-phase'), count:$(el,'.pfl-loading-count'), percent:$(el,'.pfl-loading-percent'), fill:$(el,'.pfl-progress-fill'),
        labelDownload:el.getAttribute('data-label-download'), labelRender:el.getAttribute('data-label-render'), labelFinalize:el.getAttribute('data-label-finalize'), labelUnknown:el.getAttribute('data-label-unknown')
    };
}
function setProgress(ui,percent,phase,detail,count,indeterminate){
    if(!ui.el)return;
    var value=Math.max(0,Math.min(100,Math.round(percent||0)));
    ui.phase.textContent=phase||'';ui.detail.textContent=detail||'';ui.count.textContent=count||'';ui.percent.textContent=indeterminate?'':value+'%';
    ui.fill.style.width=value+'%';ui.el.classList.toggle('is-indeterminate',!!indeterminate);
    ui.el.setAttribute('aria-valuenow',String(value));
}
function setupModal(modal,url){
    if(activeModal===modal&&activeFlip)return Promise.resolve();
    if(loadingPromise&&activeModal===modal)return loadingPromise;
    if(activeFlip){try{activeFlip.destroy();}catch(e){}activeFlip=null;}
    activeModal=modal;var token=++loadToken;
    var stage=$(modal,'.pfl-reader-stage'),book=$(modal,'.pfl-flipbook'),loading=$(modal,'.pfl-reader-loading'),error=$(modal,'.pfl-reader-error'),shell=$(modal,'.pfl-reader-shell');
    var prev=$(modal,'.pfl-prev'),next=$(modal,'.pfl-next'),current=$(modal,'.pfl-current-page'),total=$(modal,'.pfl-total-pages'),ui=progressUI(modal);
    setVisible(loading,true);setVisible(error,false);book.style.display='none';book.innerHTML='';prev.disabled=true;next.disabled=true;current.textContent='1';total.textContent='—';
    setProgress(ui,0,ui.labelDownload,ui.labelUnknown,'',true);
    loadingPromise=(async function(){
        var pdf=null,loadingTask=null;
        try{
            if(!window.pdfjsLib||!window.St||!window.St.PageFlip)throw new Error('Reader library unavailable');
            pdfjsLib.GlobalWorkerOptions.workerSrc=(window.PFLFront&&PFLFront.worker)||'';
            loadingTask=pdfjsLib.getDocument({url:url});modal._pflLoadingTask=loadingTask;
            loadingTask.onProgress=function(p){
                if(token!==loadToken||!p)return;
                var loaded=p.loaded||0,totalBytes=p.total||0;
                if(totalBytes>0){var pct=Math.min(99,loaded/totalBytes*100);setProgress(ui,pct,ui.labelDownload,bytesLabel(loaded)+' / '+bytesLabel(totalBytes),'',false);}
                else setProgress(ui,0,ui.labelDownload,loaded?bytesLabel(loaded)+' · '+ui.labelUnknown:ui.labelUnknown,'',true);
            };
            pdf=await loadingTask.promise;modal._pflLoadingTask=null;modal._pflPdf=pdf;
            if(token!==loadToken){try{pdf.destroy();}catch(e){}return;}
            var pages=[];
            setProgress(ui,0,ui.labelRender,'0 / '+pdf.numPages,'',false);
            // Render each page sequentially and report completed pages, so this phase reflects actual work.
            for(var i=1;i<=pdf.numPages;i++){
                if(token!==loadToken)throw new Error('Loading cancelled');
                var page=await pdf.getPage(i),viewport=page.getViewport({scale:1});
                var maxWidth=760,maxHeight=1050,scale=Math.min(maxWidth/viewport.width,maxHeight/viewport.height,1.6);
                var scaled=page.getViewport({scale:scale}),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
                canvas.width=Math.ceil(scaled.width);canvas.height=Math.ceil(scaled.height);
                await page.render({canvasContext:ctx,viewport:scaled}).promise;
                var wrapper=document.createElement('div');wrapper.className='page';wrapper.style.background='#fff';wrapper.appendChild(canvas);book.appendChild(wrapper);pages.push(wrapper);
                page.cleanup();
                var rendered=i/pdf.numPages*100;
                setProgress(ui,rendered,ui.labelRender,i+' / '+pdf.numPages,'',false);
            }
            if(token!==loadToken)return;
            setProgress(ui,100,ui.labelFinalize,ui.labelFinalize,'',false);
            book.style.display='flex';
            var width=pages[0]?pages[0].querySelector('canvas').width:600,height=pages[0]?pages[0].querySelector('canvas').height:800;
            var availW=stage.clientWidth||900,availH=stage.clientHeight||650,ratio=width/height,bookW=Math.min(availW-28,availH*ratio*2,1100),pageW=Math.max(180,Math.floor(bookW/2)),pageH=Math.floor(pageW/ratio);
            if(pdf.numPages===1){pageW=Math.min(availW-28,availH*ratio);pageH=Math.floor(pageW/ratio);}
            book.style.width=(pageW*(pdf.numPages===1?1:2))+'px';book.style.height=pageH+'px';
            var duration=parseInt(shell.getAttribute('data-pfl-duration')||'650',10),animation=shell.getAttribute('data-pfl-animation')||'smooth';
            if(animation==='snappy')duration=Math.min(duration,450);if(animation==='dramatic')duration=Math.max(duration,950);
            activeFlip=new St.PageFlip(book,{width:pageW,height:pageH,size:'fixed',minWidth:180,maxWidth:900,minHeight:240,maxHeight:1200,drawShadow:true,flippingTime:duration,usePortrait:true,startPage:0,autoSize:false,maxShadowOpacity:animation==='dramatic'?.42:.28,showCover:false,mobileScrollSupport:false});
            activeFlip.loadFromHTML(pages);
            function update(){if(!activeFlip)return;var n=activeFlip.getCurrentPageIndex()+1;current.textContent=String(n);total.textContent=String(pdf.numPages);prev.disabled=n<=1;next.disabled=n>=pdf.numPages;}
            activeFlip.on('flip',update);update();prev.onclick=function(){if(activeFlip)activeFlip.flipPrev();};next.onclick=function(){if(activeFlip)activeFlip.flipNext();};
            modal._pflPdf=pdf;setVisible(loading,false);
        }catch(e){
            if(token!==loadToken)return;
            console.error('PDF Flipbook:',e);setVisible(loading,false);setVisible(error,true);book.style.display='none';
            if(pdf){try{pdf.destroy();}catch(ignore){}if(modal._pflPdf===pdf)modal._pflPdf=null;}
            loadingPromise=null;
        }
    })();
    return loadingPromise;
}
function closeModal(modal){
    modal.classList.remove('pfl-is-open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('pfl-modal-open');
    if(activeModal===modal){++loadToken;if(activeFlip){try{activeFlip.destroy();}catch(e){}activeFlip=null;}if(modal._pflLoadingTask){try{modal._pflLoadingTask.destroy();}catch(e){}modal._pflLoadingTask=null;}if(modal._pflPdf){try{modal._pflPdf.destroy();}catch(e){}modal._pflPdf=null;}activeModal=null;loadingPromise=null;}
}
document.addEventListener('click',function(e){
    var trigger=e.target.closest('[data-pfl-open]');
    if(trigger){var id=trigger.getAttribute('data-pfl-open'),modal=document.querySelector('[data-pfl-modal="'+CSS.escape(id)+'"]');if(!modal)return;modal.classList.add('pfl-is-open');modal.setAttribute('aria-hidden','false');document.body.classList.add('pfl-modal-open');setupModal(modal,trigger.getAttribute('data-pfl-pdf'));return;}
    var close=e.target.closest('.pfl-reader-close');if(close){var m=close.closest('.pfl-reader-modal');if(m)closeModal(m);}
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&activeModal)closeModal(activeModal);if(activeModal&&activeFlip&&e.key==='ArrowRight')activeFlip.flipNext();if(activeModal&&activeFlip&&e.key==='ArrowLeft')activeFlip.flipPrev();});
document.addEventListener('click',function(e){if(e.target.classList.contains('pfl-reader-modal')&&activeModal)closeModal(activeModal);});
})();
