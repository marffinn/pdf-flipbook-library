jQuery(function($){
    var frame;
    function openPicker(){
        if(frame){frame.open();return;}
        frame=wp.media({title:PFLAdmin.selectTitle,button:{text:PFLAdmin.selectButton},library:{type:'application/pdf'},multiple:true});
        frame.on('select',function(){
            var selection=frame.state().get('selection');
            // Media Library owns upload and attachment creation. Refresh to show new PDFs and their shortcodes.
            if(selection && selection.length){window.location.reload();}
        });
        frame.open();
    }
    $('#pfl-upload,#pfl-empty-upload').on('click',openPicker);
    $('#pfl-viewport-size').on('input change',function(){
        $(this).closest('.pfl-range-row').find('output').text($(this).val() + '%');
    });
    $('#pfl-search').on('input',function(){
        var q=$(this).val().toLowerCase().trim(), visible=0;
        $('#pfl-grid .pfl-book-card').each(function(){
            var show=$(this).data('title').indexOf(q)!==-1;
            $(this).toggle(show); if(show) visible++;
        });
        $('#pfl-no-results').prop('hidden',visible!==0);
    });
    $(document).on('click','.pfl-copy',function(){
        var btn=$(this), value=btn.attr('data-copy');
        function success(){btn.addClass('is-copied').attr('aria-label','Copied');btn.find('.dashicons').removeClass('dashicons-admin-page').addClass('dashicons-yes');setTimeout(function(){btn.removeClass('is-copied').attr('aria-label','Copy shortcode').find('.dashicons').removeClass('dashicons-yes').addClass('dashicons-admin-page');},1600);}
        if(navigator.clipboard && window.isSecureContext){navigator.clipboard.writeText(value).then(success).catch(function(){fallback(value,success);});}
        else fallback(value,success);
    });
    function fallback(value,done){var input=$('<textarea>').val(value).appendTo('body').select();try{if(document.execCommand('copy'))done();}catch(e){}input.remove();}
});