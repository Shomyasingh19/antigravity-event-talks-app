// Global variables to store active state
let releaseEntries = [];
let selectedNote = null;
let currentFilter = 'all';
let currentTemplateStyle = 'tech';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const fetchStatus = document.getElementById('fetch-status');
const loader = document.getElementById('loader');
const errorContainer = document.getElementById('error-container');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const feedContainer = document.getElementById('feed-container');

// Composer DOM Elements
const composerPrompt = document.getElementById('composer-prompt');
const composerContent = document.getElementById('composer-content');
const selectedTypeBadge = document.getElementById('selected-type-badge');
const selectedDate = document.getElementById('selected-date');
const selectedTextPreview = document.getElementById('selected-text-preview');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const charWarning = document.getElementById('char-warning');
const tweetSubmitBtn = document.getElementById('tweet-submit-btn');

// Filters and Templates Buttons
const filterButtons = document.querySelectorAll('.filter-btn');
const templateButtons = document.querySelectorAll('.template-btn');
const tagPills = document.querySelectorAll('.tag-pill');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    setupEventListeners();
});

// Setup Events
function setupEventListeners() {
    // Refresh button
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Filters
    filterButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            renderFeed();
        });
    });

    // Template style switcher
    templateButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            templateButtons.forEach(b => b.classList.remove('active'));
            // Support clicking icon or button
            const targetBtn = e.target.closest('.template-btn');
            targetBtn.classList.add('active');
            currentTemplateStyle = targetBtn.dataset.style;
            updateTweetDraft();
        });
    });

    // Tweet text change character tracking
    tweetTextarea.addEventListener('input', () => {
        updateCharCount();
    });

    // Hashtag Appender
    tagPills.forEach(pill => {
        pill.addEventListener('click', (e) => {
            const tag = e.target.dataset.tag;
            const currentText = tweetTextarea.value.trim();
            if (!currentText.includes(tag)) {
                tweetTextarea.value = currentText + " " + tag;
                updateCharCount();
            }
        });
    });

    // Post to Twitter/X
    tweetSubmitBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const twitterUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    });
}

// Fetch Release Notes from API
async function fetchReleaseNotes(force = false) {
    showLoader(true);
    setFetchIndicator('loading', 'Fetching release notes...');
    
    try {
        const response = await fetch(`/api/release-notes${force ? '?force=true' : ''}`);
        const result = await response.json();
        
        if (result.success) {
            releaseEntries = result.data;
            renderFeed();
            showLoader(false);
            
            // Format relative/last-fetched time
            const fetchDate = new Date(result.last_fetched * 1000);
            const timeStr = fetchDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            setFetchIndicator('success', `Updated at ${timeStr}`);
        } else {
            throw new Error(result.error || 'Server returned unsuccessful response');
        }
    } catch (err) {
        console.error('Fetch error:', err);
        showError(err.message || 'Failed to fetch release notes.');
        showLoader(false);
        setFetchIndicator('error', 'Error updating feed');
    }
}

// Render Feed to UI
function renderFeed() {
    feedContainer.innerHTML = '';
    
    if (releaseEntries.length === 0) {
        feedContainer.innerHTML = `
            <div class="loader-container">
                <i class="fa-solid fa-folder-open" style="font-size: 3rem; color: var(--text-muted);"></i>
                <p>No release notes found.</p>
            </div>
        `;
        return;
    }

    let displayedGroupsCount = 0;

    releaseEntries.forEach(entry => {
        // Filter notes within this date entry
        const filteredNotes = entry.notes.filter(note => {
            if (currentFilter === 'all') return true;
            return note.type.toLowerCase() === currentFilter;
        });

        if (filteredNotes.length === 0) return; // Skip date header if no notes match filter
        displayedGroupsCount++;

        // Create Date Group Element
        const groupDiv = document.createElement('div');
        groupDiv.className = 'release-date-group';
        
        const headerDiv = document.createElement('div');
        headerDiv.className = 'group-date-header';
        headerDiv.innerHTML = `
            <h3>${entry.date}</h3>
            <div class="group-date-line"></div>
        `;
        groupDiv.appendChild(headerDiv);

        // Append note cards inside the group
        filteredNotes.forEach(note => {
            const card = createNoteCard(entry, note);
            groupDiv.appendChild(card);
        });

        feedContainer.appendChild(groupDiv);
    });

    if (displayedGroupsCount === 0) {
        feedContainer.innerHTML = `
            <div class="loader-container" style="padding: 3rem 1rem;">
                <i class="fa-solid fa-filter-slash" style="font-size: 2.5rem; color: var(--text-muted); margin-bottom: 0.5rem;"></i>
                <p>No updates match the selected filter "${currentFilter}".</p>
            </div>
        `;
    }
}

// Create Card Element for a Release Note
function createNoteCard(entry, note) {
    const card = document.createElement('div');
    card.className = 'note-card';
    
    // Classify category for style styling
    const categoryClass = note.type.toLowerCase().replace(/\s+/g, '-');
    card.classList.add(`category-${categoryClass}`);
    
    // Set custom property for category color
    let categoryColor = 'var(--color-update)';
    if (categoryClass.includes('feature')) categoryColor = 'var(--color-feature)';
    else if (categoryClass.includes('change')) categoryColor = 'var(--color-change)';
    else if (categoryClass.includes('deprecated')) categoryColor = 'var(--color-deprecated)';
    else if (categoryClass.includes('fix')) categoryColor = 'var(--color-fix)';
    card.style.setProperty('--category-color', categoryColor);

    // If active selected note, retain active CSS class
    if (selectedNote && selectedNote.noteId === `${entry.id}-${note.type}`) {
        card.classList.add('selected');
    }

    // Direct X link
    const cleanText = stripHtml(note.content_html);
    const excerpt = cleanText.length > 150 ? cleanText.substring(0, 147) + '...' : cleanText;

    card.innerHTML = `
        <div class="card-header">
            <div class="card-badges">
                <span class="badge badge-${categoryClass}">${note.type}</span>
            </div>
            <span class="card-date">${entry.date}</span>
        </div>
        <div class="card-content">
            ${note.content_html}
        </div>
        <div class="card-actions">
            <button class="card-action-btn tweet-btn-direct" title="Tweet this update directly">
                <i class="fa-brands fa-x-twitter"></i>
            </button>
        </div>
    `;

    // Process all internal anchor links to open in a new tab
    const links = card.querySelectorAll('.card-content a');
    links.forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        // Prevent clicking link from bubbling and selecting card
        link.addEventListener('click', (e) => e.stopPropagation());
    });

    // Event listener: Selection logic
    card.addEventListener('click', () => {
        selectNoteCard(card, entry, note, categoryColor);
    });

    // Event listener: Direct Tweet button
    const directTweetBtn = card.querySelector('.tweet-btn-direct');
    directTweetBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // prevent card selection trigger
        selectNoteCard(card, entry, note, categoryColor);
        // Direct open Tweet share
        setTimeout(() => {
            tweetSubmitBtn.click();
        }, 100);
    });

    return card;
}

// Select note and load Composer
function selectNoteCard(cardElement, entry, note, categoryColor) {
    // Unselect previous
    document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
    
    // Select current
    cardElement.classList.add('selected');
    
    // Set selected status
    selectedNote = {
        noteId: `${entry.id}-${note.type}`,
        type: note.type,
        date: entry.date,
        content_html: note.content_html,
        link: entry.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes'
    };

    // Load into Composer UI
    composerPrompt.classList.add('hidden');
    composerContent.classList.remove('hidden');
    
    selectedTypeBadge.className = `badge badge-${note.type.toLowerCase().replace(/\s+/g, '-')}`;
    selectedTypeBadge.innerText = note.type;
    selectedDate.innerText = entry.date;
    
    // Excerpt preview
    const rawText = stripHtml(note.content_html);
    selectedTextPreview.innerText = rawText;
    
    // Set variable preview color for layout borders
    composerContent.style.setProperty('--selected-preview-color', categoryColor);

    // Build tweet draft based on style
    updateTweetDraft();
}

// Create Tweet Draft based on templates
function updateTweetDraft() {
    if (!selectedNote) return;

    const rawText = stripHtml(selectedNote.content_html);
    
    // Clean whitespace and line endings
    const cleanText = rawText.trim().replace(/\s+/g, ' ');
    
    // Shorten excerpt for the tweet to guarantee space for hashtags and link
    const maxExcerptLen = 135;
    const textExcerpt = cleanText.length > maxExcerptLen 
        ? cleanText.substring(0, maxExcerptLen - 3) + '...'
        : cleanText;
        
    const link = selectedNote.link;
    const date = selectedNote.date;
    const type = selectedNote.type;

    let draft = '';

    if (currentTemplateStyle === 'tech') {
        const typeEmoji = {
            'feature': '🚀 BigQuery Feature',
            'change': '⚙️ BigQuery Change',
            'deprecated': '⚠️ BigQuery Deprecated',
            'fix': '🛠️ BigQuery Fix',
            'update': '📝 BigQuery Update'
        }[type.toLowerCase()] || '📢 BigQuery Update';

        draft = `${typeEmoji} (${date}):\n\n${textExcerpt}\n\nDetails: ${link}\n#BigQuery #GoogleCloud`;
    } 
    else if (currentTemplateStyle === 'summary') {
        draft = `Google Cloud has announced a BigQuery ${type.toLowerCase()} (${date}):\n\n"${textExcerpt}"\n\nRelease notes details: ${link}`;
    } 
    else if (currentTemplateStyle === 'hype') {
        draft = `🔥 NEW release in #BigQuery alert! 🚨\n\nType: ${type}\nDate: ${date}\n\n👉 "${textExcerpt}"\n\nCheck out: ${link} #GCP #DataAnalytics #Cloud`;
    }

    tweetTextarea.value = draft;
    updateCharCount();
}

// Track character limit
function updateCharCount() {
    const text = tweetTextarea.value;
    const len = text.length;
    
    charCounter.innerText = `${len} / 280`;
    
    if (len > 280) {
        charCounter.className = 'char-counter over-limit';
        charWarning.classList.remove('hidden');
        tweetSubmitBtn.disabled = true;
        tweetSubmitBtn.style.opacity = '0.5';
        tweetSubmitBtn.style.cursor = 'not-allowed';
    } else if (len > 250) {
        charCounter.className = 'char-counter near-limit';
        charWarning.classList.add('hidden');
        tweetSubmitBtn.disabled = false;
        tweetSubmitBtn.style.opacity = '1';
        tweetSubmitBtn.style.cursor = 'pointer';
    } else {
        charCounter.className = 'char-counter';
        charWarning.classList.add('hidden');
        tweetSubmitBtn.disabled = false;
        tweetSubmitBtn.style.opacity = '1';
        tweetSubmitBtn.style.cursor = 'pointer';
    }
}

// Strip HTML tags helper
function stripHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || doc.body.innerText || '';
}

// Loader UI controls
function showLoader(show) {
    if (show) {
        loader.classList.remove('hidden');
        feedContainer.classList.add('hidden');
        errorContainer.classList.add('hidden');
        refreshIcon.classList.add('spin');
        refreshBtn.disabled = true;
    } else {
        loader.classList.add('hidden');
        feedContainer.classList.remove('hidden');
        refreshIcon.classList.remove('spin');
        refreshBtn.disabled = false;
    }
}

// Error UI controls
function showError(msg) {
    errorMessage.innerText = msg;
    errorContainer.classList.remove('hidden');
    feedContainer.classList.add('hidden');
    loader.classList.add('hidden');
    refreshIcon.classList.remove('spin');
    refreshBtn.disabled = false;
}

// Status indicator updater
function setFetchIndicator(state, message) {
    fetchStatus.className = 'status-indicator';
    fetchStatus.classList.add(state);
    
    const textElem = fetchStatus.querySelector('.status-text');
    textElem.innerText = message;
}
