window.__OPEN_LOGIN__ = false;

let tabTimeout;

$(document).ready(function () {

    $(document).on('click', '.tab-trigger[data-tab="loginTab"]', function (e) {

        if (!window.__OPEN_LOGIN__) {
            e.preventDefault();
            return false;
        }

    });

    let lastScrollTop = 0;
    const scrollThreshold = 5; // Minimum scroll delta to trigger
    const $topBar = $('.top-bar');
    const $header = $('.main-header');
    const $heroSlider = $('.hero-slider');

    $(window).on('scroll', function () {
        let st = $(this).scrollTop();
        const isMobile = window.innerWidth <= 768;

        // Ignore minor scroll movements
        if (Math.abs(st - lastScrollTop) <= scrollThreshold) return;

        if (st <= 0) {
            // Top of page
            if (!isMobile) $topBar.slideDown(200);
            $header.css('top', isMobile ? '0px' : '45px');
            $heroSlider.removeClass('fullscreen shifted');
            $('.header-tab').not('#loginTab').css('top', isMobile ? '80px' : '95px');
        } else if (st > lastScrollTop) {
            // Scrolling down
            if (!isMobile) $topBar.slideUp(200);
            $header.css('top', '0px');
            $heroSlider.addClass('fullscreen shifted');
            $('.header-tab').not('#loginTab').css('top', isMobile ? '60px' : '70px');
        } else {
            // Scrolling up
            if (!isMobile) $topBar.slideDown(200);
            $header.css('top', isMobile ? '0px' : '45px');
            $heroSlider.removeClass('fullscreen shifted');
            $('.header-tab').not('#loginTab').css('top', isMobile ? '80px' : '95px');
        }

        lastScrollTop = st;
    });

    const $headerMenu = $('#inlineMenu');
    const $toggle = $('#menuToggle');

    function isMobileView() {
        return window.innerWidth <= 1024;
    }

    function openHeaderMenu() {
        // hide header tabs before opening menu
        $('.header-tab').stop(true, true).hide();

        $headerMenu.stop(true, true);

        if (isMobileView()) {
            $headerMenu
                .css('display', 'flex')
                .hide()
                .slideDown(200, function () {
                    $headerMenu.addClass('show');
                });
        } else {
            $headerMenu.css('display', 'flex');
            requestAnimationFrame(() => {
                $headerMenu.addClass('show');
            });
        }
    }

    function closeHeaderMenu() {
        $headerMenu.stop(true, true);

        if (isMobileView()) {
            $headerMenu.slideUp(200, function () {
                $headerMenu.removeClass('show').css('display', 'none');
            });
        } else {
            $headerMenu.removeClass('show').css('display', 'none');
        }
    }

    function toggleHeaderMenu() {
        if ($headerMenu.hasClass('show') || $headerMenu.is(':visible')) {
            closeHeaderMenu();
        } else {
            openHeaderMenu();
        }
    }

    $toggle.on('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        // Never open login tab from 3-dot click
        $('#loginTab').stop(true, true).hide();

        toggleHeaderMenu();
    });

    $(document).on('click', function (e) {
        if (
            !$headerMenu.is(e.target) &&
            $headerMenu.has(e.target).length === 0 &&
            !$toggle.is(e.target) &&
            $toggle.has(e.target).length === 0
        ) {
            closeHeaderMenu();
        }
    });

    $(window).on('resize', function () {
        closeHeaderMenu();

        if (!isMobileView()) {
            $('.header-tab').not('#loginTab').css('top', '95px');
        }
    });

    // Mobile only: open About / Services / Login tabs on click
    $(document).on('click', '#inlineMenu a.tab-trigger', function (e) {

        if (!isMobileView()) return;

        const tabId = $(this).data('tab');

        // Block loginTab unless allowed
        if (tabId === 'loginTab' && !window.__OPEN_LOGIN__) {
            e.preventDefault();
            return false;
        }

        e.preventDefault();
        e.stopPropagation();

        $('.header-tab').stop(true, true).hide();

        closeHeaderMenu();

        if (tabId && $('#' + tabId).length) {

            // Prevent generic system from controlling loginTab
            if (tabId === 'loginTab') return;

            $('#' + tabId).stop(true, true).slideDown(250);

            $('html, body').animate({
                scrollTop: $('#' + tabId).offset().top - 90
            }, 400);
        }

    });

    // Header Tab open on hover (generic, non-login)
    // Header tab hover only for desktop
    if (window.innerWidth > 1024) {
        $('.tab-trigger').hover(function () {
            clearTimeout(tabTimeout);

            const tabId = $(this).data('tab');

            // Completely ignore loginTab in generic tab system
            if (tabId === 'loginTab') return;

            $('.header-tab').not('#' + tabId).stop(true, true).slideUp(100);
            $('#' + tabId).stop(true, true).slideDown(200);

        }, function () {
            const tabId = $(this).data('tab');
            const $paired = $('#' + tabId);

            tabTimeout = setTimeout(() => {
                if (tabId === 'loginTab') return;
                if (!$paired.is(':hover') && !containsFocus($paired)) {
                    $paired.slideUp(200);
                }
            }, 500);
        });

        $('.header-tab').hover(function () {
            clearTimeout(tabTimeout);
        }, function () {
            const $self = $(this);

            if ($self.attr('id') === 'loginTab') return;

            tabTimeout = setTimeout(() => {
                if (!$self.is(':hover') && !containsFocus($self)) {
                    $self.slideUp(200);
                }
            }, 500);
        });
    }

    // helper used in multiple places
    function containsFocus($el) {
        const a = document.activeElement;
        return a && $el.get(0).contains(a);
    }

    // keep tab open while hovering over ANY header-tab (including login)
    $('.header-tab').hover(function () {
        clearTimeout(tabTimeout);
    }, function () {
        const $self = $(this);

        // generic tabs can auto-close; loginTab is handled by its dedicated logic
        if ($self.attr('id') === 'loginTab') return;

        tabTimeout = setTimeout(() => {
            if (!$self.is(':hover') && !containsFocus($self)) {
                $self.slideUp(200);
            }
        }, 500);
    });

    const swiper = new Swiper(".mySwiper", {
        loop: true,
        autoplay: {
            delay: 5000,
            disableOnInteraction: false,
        },
        effect: "fade",
        fadeEffect: { crossFade: true },
        pagination: {
            el: ".swiper-pagination",
            clickable: true,
        }
    });

    $(document).on('click', '.toggle-detail', function () {
        const $clickedCard = $(this).closest('.service-card');
        const $clickedDetail = $clickedCard.find('.service-detail');
        const $section = $('.services-section');
        const $header = $('.section-header');
        const index = parseInt($clickedCard.data('index'));

        const isExpanding = !$(this).hasClass('expanded');

        // Collapse all others
        $('.toggle-detail').not(this).removeClass('expanded').text('Read More');
        $('.service-detail').not($clickedDetail).slideUp(300);

        // Remove background if any
        if (isExpanding) {
            const bg = $clickedCard.data('bg');
            $section.css('background-image', `url(${bg})`).addClass('bg-active');
        } else {
            $section.css('background-image', 'none').removeClass('bg-active');
        }

        // Toggle this card
        $(this).toggleClass('expanded').text(isExpanding ? 'Read Less' : 'Read More');
        $clickedDetail.slideToggle(300);

        // Change text color to white if any is expanded, else reset to black
        const anyExpanded = $('.toggle-detail.expanded').length > 0;
        if (anyExpanded || isExpanding) {
            $header.addClass('white-text');
        } else {
            $header.removeClass('white-text');
        }
    });

    // Header service tab navigation
    $('a[href^="#"]').on('click', function (e) {
        e.preventDefault();
        const target = this.hash;
        const $target = $(target);
        if ($target.length) {
            $('html, body').animate({
                scrollTop: $target.offset().top - 100
            }, 600);
        }
    });

    // Header tab animation
    animateCardsOnScroll();
    $(window).on('scroll', animateCardsOnScroll);

    // --- Login tab: desktop hover, mobile click, no touchstart close ---
    (function () {
        const $loginTab = $('#loginTab');
        const $loginTrig = $('[data-tab="loginTab"]');
        let closeTimer = null;

        function isMobile() {
            return window.innerWidth <= 1024;
        }

        function openLoginTab() {

            clearTimeout(closeTimer);

            $loginTab.addClass('show-login');
        }

        function closeLoginTab() {

            clearTimeout(closeTimer);

            $loginTab.removeClass('show-login');
        }

        function scheduleClose() {
            clearTimeout(closeTimer);
            closeTimer = setTimeout(() => {
                if (!isMobile() && !isHovering($loginTab) && !containsFocus($loginTab)) {
                    closeLoginTab();
                }
            }, 400);
        }

        function isHovering($el) {
            return $el.is(':hover');
        }

        function containsFocus($el) {
            const active = document.activeElement;
            return active && $el.get(0).contains(active);
        }

        // Login trigger ONLY on click

        $loginTrig.off('click').on('click', function (e) {

            e.preventDefault();

            e.stopPropagation();

            if ($loginTab.is(':visible')) {

                closeLoginTab();

            } else {

                openLoginTab();
            }
        });

        $loginTab.on('mouseenter focusin', function () {
            clearTimeout(closeTimer);
            $(this).stop(true, true).show();
        });

        $loginTab.on('mouseleave', function () {
            if (!isMobile()) scheduleClose();
        });

        $loginTab.on('focusout', function () {
            setTimeout(() => {
                if (!isMobile() && !isHovering($loginTab) && !containsFocus($loginTab)) {
                    scheduleClose();
                }
            }, 0);
        });

        // Close only on click, not touchstart/mousedown
        $(document).on('click', function (e) {
            const $t = $(e.target);
            if ($t.closest('#loginTab, [data-tab="loginTab"]').length === 0) {
                closeLoginTab();
            }
        });

        $(document).on('keydown', function (e) {
            if (e.key === 'Escape') {
                closeLoginTab();
            }
        });
    })();

    $('#adminLoginForm').on('submit', function () {
        const $btn = $('#loginSubmitBtn');
        const $loader = $('#loginLoader');

        $btn.prop('disabled', true).hide();
        $loader.show();

        // only fallback UI restore if page stays on same screen
        setTimeout(() => {
            if (document.visibilityState === 'visible') {
                $loader.hide();
                $btn.prop('disabled', false).show();
            }
        }, 5000);
    });

    //Whatsapp-chat
    $('#whatsappToggle').on('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        $('#chat-popup').fadeToggle(150);
    });

    $('#start-chat').on('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const phoneNumber = "971523194073";
        const message = encodeURIComponent("Hi, I’d like to get in touch with GTS Logistics & Air Cargo Services. Is someone available to chat?");
        const whatsappURL = `https://wa.me/${phoneNumber}?text=${message}`;

        window.location.href = whatsappURL;
    });

    // Hide chat popup when clicked outside
    $(document).on("click", function (event) {
        if (!$(event.target).closest("#whatsapp-chat, #chat-popup").length) {
            $("#chat-popup").fadeOut();
        }
    });

    // GTS Portal Login - Password visibility toggle
    const $passwordInput = $('#password');
    const $togglePassword = $('#togglePassword');

    $togglePassword.on('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const isPassword = $passwordInput.attr('type') === 'password';

        $passwordInput.attr('type', isPassword ? 'text' : 'password');

        $(this).attr(
            'aria-label',
            isPassword ? 'Hide password' : 'Show password'
        );

        $(this).attr('aria-pressed', isPassword ? 'true' : 'false');

        $(this).find('i').attr(
            'data-lucide',
            isPassword ? 'eye-off' : 'eye'
        );

        lucide.createIcons();
    });

    // Back-to-top
    const topBtn = document.getElementById('back-to-top');
    if (topBtn) {
        const threshold = 700; // px from top before showing
        const toggleTopBtn = () => {
            if (window.scrollY > threshold) {
                topBtn.classList.add('show');
            } else {
                topBtn.classList.remove('show');
            }
        };

        window.addEventListener('scroll', toggleTopBtn, { passive: true });
        toggleTopBtn(); // set initial state

        topBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // ---------- Dashboard: search ----------
    const $dashSearch = $('.dash-searchbar input');
    const $cards = $('#admin-dashboard .tool-card');

    $dashSearch.on('input', function () {
        const q = $(this).val().trim().toLowerCase();
        if (!q) { $cards.show(); return; }
        $cards.each(function () {
            const name = ($(this).data('tool-name') || '').toLowerCase();
            const desc = ($(this).data('tool-desc') || '').toLowerCase();
            $(this).toggle(name.includes(q) || desc.includes(q));
        });
    });

    // ---------- Dashboard: gear popover + reset password modal ----------
    const $gearBtn = $('.dash-icon-btn');                  // your gear button
    const $dashMenu = $('.dash-settings-popover');
    const $resetModal = $('#resetPassModal');

    $gearBtn.on('click', function (e) {
        e.stopPropagation();
        $dashMenu.toggle();   // simple toggle
    });

    // close popover on outside click
    $(document).on('click', function (e) {
        if (!$(e.target).closest('.dash-settings-popover, .dash-icon-btn').length) {
            $dashMenu.hide();
        }
    });

    $('#btn-open-reset').off('click').on('click', openResetModal);
    $('#resetCancel').off('click').on('click', closeResetModal);

    // click on overlay to close
    $(document).on('click', function (e) {
        if ($(e.target).is('#resetPassModal')) closeResetModal();
    });

    // ESC to close
    $(document).on('keydown', function (e) {
        if (e.key === 'Escape' && $('#resetPassModal').hasClass('show')) closeResetModal();
    });

    // submit with AJAX (optional). If you prefer full POST, remove this block.
    $('#resetPassForm').on('submit', function (e) {
        e.preventDefault();
        const $form = $(this);
        $.ajax({
            url: $form.attr('action'),
            method: 'POST',
            data: $form.serialize(),
            headers: { 'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content') },
            success: function () {
                alert('Password updated.');
                $form[0].reset();
                $resetModal.removeClass('show');
            },
            error: function (xhr) {
                const msg = xhr.responseJSON?.message || 'Update failed. Check your current password.';
                alert(msg);
            }
        });
    });

    $cards.each(function () {
        const iso = $(this).data('last-updated');
        const txt = timeAgo(iso);
        $(this).find('.tool-updated span').text(txt);
    });

    // when "Open" clicked — record and go
    $('#admin-dashboard').on('click', '.tool-actions .btn-primary-dark', function (e) {
        // let users open in new tab/window with ctrl/cmd/middle-click
        if (e.which === 2 || e.ctrlKey || e.metaKey) return;

        const $a = $(this);
        const $card = $a.closest('.tool-card');
        const id = $card.data('tool-id');

        // Prefer the anchor's href; fallback to data-open-href
        const href = $a.attr('href') || $card.data('open-href');

        if (href) {
            e.preventDefault();
            bumpTool(id);
            window.location.assign(href); // keeps history consistent
        }
    });

    applyOrder();

    // Password eye toggles for reset modal
    $(document).on('click', '.pw-toggle', function () {
        const id = $(this).data('target');
        const $inp = $('#' + id);
        const $icon = $(this).find('i');

        if (!$inp.length) return;
        const nowType = $inp.attr('type') === 'password' ? 'text' : 'password';
        $inp.attr('type', nowType);

        // toggle eye / eye-slash
        if ($icon.hasClass('fa-eye')) {
            $icon.removeClass('fa-eye').addClass('fa-eye-slash');
        } else if ($icon.hasClass('fa-eye-slash')) {
            $icon.removeClass('fa-eye-slash').addClass('fa-eye');
        } else {
            // fallback for regular/solid variants
            $icon.toggleClass('fa-eye fa-eye-slash').toggleClass('fa-regular fa-solid');
        }
    });

    // Also close modal if top-right X or footer cancel is clicked
    $('#resetCancel, #resetCancelFooter').on('click', closeResetModal);

    // Auto scroll for after submit newsletter and contact
    const $newsletterSection = $('#newsletter-section');
    const $newsletterMsg = $newsletterSection.find('.contact-success');

    if ($newsletterMsg.length) {
        $('html, body').animate({
            scrollTop: $newsletterSection.offset().top - 80
        }, 600);
    }

    const $contactSection = $('#contact-section');
    const $contactMsg = $contactSection.find('.contact-success');
    const $hasErrors = $contactSection.find('small.e').length > 0;

    if ($contactMsg.length || $hasErrors) {
        $('html, body').animate({
            scrollTop: $contactSection.offset().top - 80
        }, 600);
    }

    // =========================
    // GTS REVIEWS - NEW STABLE SLIDER
    // =========================

    const gtsReviewsSwiper = new Swiper(".gtsCylinderSwiper", {

        loop: true,

        slidesPerView: 'auto',

        centeredSlides: true,

        spaceBetween: 26,

        speed: 8000,

        allowTouchMove: true,

        grabCursor: true,

        simulateTouch: true,

        autoplay: {
            delay: 0,
            disableOnInteraction: false,
            pauseOnMouseEnter: false,
        },

        freeMode: false,

        observer: true,

        observeParents: true,

        breakpoints: {

            320: {
                spaceBetween: 18,
            },

            768: {
                spaceBetween: 24,
            },

            1200: {
                spaceBetween: 26
            }
        }
    });

    // ===================================
    // MULTI ACTIVE REVIEW CARDS
    // ===================================

    function updateActiveSlides(swiper) {

        // Remove all active classes first
        swiper.slides.forEach((slide) => {

            slide.classList.remove(
                'gts-real-active'
            );
        });

        const activeIndex =
            swiper.activeIndex;

        const totalSlides =
            swiper.slides.length;

        // MOBILE = only center card
        if (window.innerWidth <= 768) {

            const activeSlide =
                swiper.slides[activeIndex];

            if (activeSlide) {

                void activeSlide.offsetWidth;

                activeSlide.classList.add(
                    'gts-real-active'
                );
            }

            return;
        }

        // DESKTOP = center + left + right

        const indexes = [

            activeIndex - 1,
            activeIndex,
            activeIndex + 1
        ];

        indexes.forEach((index) => {

            // Loop correction
            let fixedIndex = index;

            if (fixedIndex < 0) {
                fixedIndex = totalSlides - 1;
            }

            if (fixedIndex >= totalSlides) {
                fixedIndex = 0;
            }

            const slide =
                swiper.slides[fixedIndex];

            if (!slide) return;

            // Restart animation
            void slide.offsetWidth;

            slide.classList.add(
                'gts-real-active'
            );
        });
    }

    /* Init */

    gtsReviewsSwiper.on('init', function () {

        updateActiveSlides(this);
    });

    /* On slide change */

    gtsReviewsSwiper.on(
        'slideChangeTransitionStart',
        function () {

            updateActiveSlides(this);
        }
    );

    /* Resize */

    window.addEventListener('resize', () => {

        updateActiveSlides(gtsReviewsSwiper);
    });

    /* First run */

    setTimeout(() => {

        updateActiveSlides(gtsReviewsSwiper);

    }, 200);

    /* ===================================
       STATS COUNTER FIX
    =================================== */

    (function () {

        const statsSection =
            document.querySelector('.reviews-stats');

        if (!statsSection) return;

        let started = false;

        function runCounters() {

            if (started) return;

            const rect =
                statsSection.getBoundingClientRect();

            if (rect.top < window.innerHeight - 100) {

                started = true;

                document.querySelectorAll('.stat-item')
                    .forEach((item) => {

                        const target =
                            parseInt(item.dataset.count);

                        const num =
                            item.querySelector('.stat-number');

                        let current = 0;

                        const duration = 2200;

                        const increment =
                            target / (duration / 16);

                        let suffix = '';

                        const label =
                            item.querySelector('.stat-label')
                                .innerText;

                        if (label.includes('%')) {
                            suffix = '%';
                        }

                        else if (
                            label.includes('Countries')
                        ) {
                            suffix = '+';
                        }

                        else if (
                            label.includes('24/7')
                        ) {
                            suffix = '/7';
                        }

                        const timer = setInterval(() => {

                            current += increment;

                            if (current >= target) {

                                current = target;

                                clearInterval(timer);
                            }

                            num.innerText =
                                Math.floor(current) + suffix;

                        }, 16);

                    });
            }
        }

        window.addEventListener(
            'scroll',
            runCounters
        );

        runCounters();

    })();


    // ===================================
    // GTS SERVICES PARALLAX + ANIMATION
    // ===================================

    (function () {

        const panels = document.querySelectorAll('.gts-service-panel');

        if (!panels.length) return;

        function animatePanels() {

            panels.forEach(panel => {

                const rect = panel.getBoundingClientRect();

                const trigger = window.innerHeight * 0.82;

                if (rect.top < trigger) {
                    panel.classList.add('active');
                }

                // PARALLAX IMAGE
                const image = panel.querySelector('.gts-service-image');

                const speed = parseFloat(panel.dataset.speed || 1);

                const move = rect.top * 0.06 * speed;

                image.style.transform = `translateY(${move}px)`;
            });
        }

        window.addEventListener('scroll', animatePanels);

        animatePanels();

    })();

    // ===================================
    // GTS PREMIUM SERVICES REVEAL EFFECT
    // ===================================

    (function () {

        const serviceItems =
            $('.gts-service-item');

        function animateServices() {

            const trigger =
                window.innerHeight * 0.78;

            serviceItems.each(function () {

                const item = $(this);

                const rect =
                    this.getBoundingClientRect();

                // ENTER VIEW
                if (rect.top < trigger) {

                    item.addClass('active');

                }

            });
        }

        // INITIAL STATE
        serviceItems.removeClass('active');

        // SCROLL
        $(window).on(
            'scroll',
            animateServices
        );

        // FIRST LOAD
        setTimeout(() => {

            animateServices();

        }, 200);

    })();

    // Particle Animation
    function createParticle() {
        const particle = document.createElement('div');
        particle.className = 'absolute w-2 h-2 bg-[#FDCA31]/20 rounded-full pointer-events-none';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.top = '100%';
        particle.style.animation = `float-up ${5 + Math.random() * 5}s linear forwards`;
        $('#particles').append(particle);

        setTimeout(() => particle.remove(), 10000);
    }

    setInterval(createParticle, 300);

    function initServicesPage() {
        // Counter Animation
        const $counters = $('.counter');
        let counted = false;

        function animateCounters() {
            $counters.each(function () {
                const $this = $(this);
                const target = parseInt($this.data('target'), 10) || 0;
                const duration = 2000;
                const startTime = performance.now();

                function updateCounter(currentTime) {
                    const elapsed = currentTime - startTime;
                    const progress = Math.min(elapsed / duration, 1);
                    const easeOutQuart = 1 - Math.pow(1 - progress, 4);
                    const current = Math.floor(easeOutQuart * target);

                    $this.text(current + (target > 100 && progress === 1 ? '+' : ''));

                    if (progress < 1) requestAnimationFrame(updateCounter);
                }
                requestAnimationFrame(updateCounter);
            });
        }

        if ($counters.length) {
            const statsSection = $counters.first().closest('section')[0];
            if (statsSection && 'IntersectionObserver' in window) {
                const io = new IntersectionObserver((entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting && !counted) {
                            counted = true;
                            animateCounters();
                            io.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.5 });

                io.observe(statsSection);
            } else {
                animateCounters();
            }
        }

        // Parallax for hero media
        const $heroVideo = $('#servicesHero video, #servicesHero img');

        if ($heroVideo.length) {

            $(window).on('scroll.servicesHeroParallax', function () {

                const y = $(window).scrollTop();

                $heroVideo.css(
                    'transform',
                    `translateY(${y * 0.15}px) scale(1.03)`
                );

            });

        }

        console.log('Services Page Loaded');
    }

    if ($('#gtsServicesPage').length) {

        initServicesPage();
    }

    // ===== HOMEPAGE FAQ =====
    $(document).on('click', '.faq-question', function () {

        const $item = $(this).closest('.faq-item');

        $('.faq-item').not($item).removeClass('active');
        $('.faq-item').not($item)
            .find('.faq-answer')
            .stop(true, true)
            .slideUp(250);

        $item.toggleClass('active');

        if ($item.hasClass('active')) {

            $item.find('.faq-answer')
                .stop(true, true)
                .slideDown(250);

        } else {

            $item.find('.faq-answer')
                .stop(true, true)
                .slideUp(250);
        }
    });

    // =========================================
    // GTSX SERVICE DETAIL FAQ
    // =========================================

    // First open
    $('.gtsx-card.active')
        .find('.gtsx-answer')
        .show();

    // Click Event
    $(document).on('click', '.gtsx-question', function () {

        const $card = $(this).closest('.gtsx-card');

        // IF ALREADY OPEN
        if ($card.hasClass('active')) {

            $card.removeClass('active');

            $card.find('.gtsx-answer')
                .stop(true, true)
                .slideUp(250);

        }

        // OPEN NEW
        else {

            $('.gtsx-card')
                .removeClass('active')
                .find('.gtsx-answer')
                .stop(true, true)
                .slideUp(250);

            $card.addClass('active');

            $card.find('.gtsx-answer')
                .stop(true, true)
                .slideDown(250);

        }

    });
});

function animateCardsOnScroll() {
    $('.service-card').each(function () {
        const cardTop = $(this).offset().top;
        const scrollTop = $(window).scrollTop();
        const windowHeight = $(window).height();

        if (cardTop < scrollTop + windowHeight - 100) {
            $(this).addClass('animate-in');
        }
    });
}

function timeAgo(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const s = Math.floor((Date.now() - d.getTime()) / 1000);
    if (s < 60) return 'Updated just now';
    const m = Math.floor(s / 60); if (m < 60) return `Updated ${m}m ago`;
    const h = Math.floor(m / 60); if (h < 24) return `Updated ${h}h ago`;
    const d2 = Math.floor(h / 24); if (d2 < 30) return `Updated ${d2}d ago`;
    const mo = Math.floor(d2 / 30); if (mo < 12) return `Updated ${mo}mo ago`;
    const y = Math.floor(mo / 12); return `Updated ${y}y ago`;
}

const userId = $('#admin-dashboard').data('user-id') || 'anon';
const storeKey = `gts:recent:${userId}`;

function readOrder() {
    try { return JSON.parse(localStorage.getItem(storeKey)) || []; }
    catch { return []; }
}
function writeOrder(ids) { localStorage.setItem(storeKey, JSON.stringify(ids)); }

function bumpTool(id) {
    if (!id) return;
    const list = readOrder().filter(x => x !== id);
    list.unshift(id);
    writeOrder(list.slice(0, 20)); // cap
}

function applyOrder() {
    const order = readOrder();
    const $grid = $('.dash-tools-grid');
    // move known cards to the front in order
    order.slice().reverse().forEach(id => {
        const $card = $grid.find(`.tool-card[data-tool-id="${id}"]`);
        if ($card.length) $card.prependTo($grid);
    });
}

function openResetModal() {
    const $modal = $('#resetPassModal');
    const $dashMenu = $('.dash-settings-popover');
    $dashMenu.hide();
    $modal.addClass('show').attr('aria-hidden', 'false');
    $('body').addClass('modal-open');
    // let the dialog paint before focusing the field
    setTimeout(() => {
        $modal.find('input[name="current_password"]').trigger('focus');
    }, 0);
}

function closeResetModal() {
    const $modal = $('#resetPassModal');
    $modal.removeClass('show').attr('aria-hidden', 'true');
    $('body').removeClass('modal-open');
}

// --- Special offer scroll bar ---
(function () {
    const bar = document.getElementById('scrollOfferBar');
    if (!bar) return; // home only

    // If this is the Amazon page bar, do nothing (always visible)
    if (bar.classList.contains('amazon-offer-bar')) {
        return;
    }

    let lastScrollY = window.scrollY;
    const showAt = 700;   // px from top to start showing

    window.addEventListener('scroll', function () {
        const y = window.scrollY;

        const scrollingDown = y > lastScrollY;
        const scrollingUp = y < lastScrollY;

        // Show when user scrolls down past threshold
        if (scrollingDown && y > showAt) {
            bar.classList.add('visible');
        }

        // Hide when user scrolls UP, or goes back above threshold
        if (scrollingUp || y <= showAt) {
            bar.classList.remove('visible');
        }

        lastScrollY = y;
    });
})();

