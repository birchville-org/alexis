<template>
  <div class="alexis-app" :data-theme="currentTheme">
    <!-- Header (Hidden in strict embed mode or minimal embed header) -->
    <header v-if="!isEmbedded" class="app-header">
      <div class="header-left">
        <img :src="logoSrc" alt="Alexis" class="header-logo" />
        <div class="header-title-wrap">
          <h1 class="header-title">Alexis</h1>
          <span class="header-tagline">{{ t("app.tagline") }}</span>
        </div>
      </div>

      <nav class="header-nav">
        <button
          :class="['nav-btn', { active: currentTab === 'trainer' }]"
          @click="currentTab = 'trainer'"
        >
          {{ t("nav.trainer") }}
        </button>
        <button
          :class="['nav-btn', { active: currentTab === 'explorer' }]"
          @click="currentTab = 'explorer'"
        >
          {{ t("nav.explorer") }}
        </button>
        <button
          :class="['nav-btn', { active: currentTab === 'corpora' }]"
          @click="currentTab = 'corpora'"
        >
          {{ t("nav.corpora") }}
        </button>
        <button
          :class="['nav-btn', { active: currentTab === 'dictionary' }]"
          @click="openDictionaryTab"
        >
          {{ t("nav.dictionary") }}
        </button>
        <button
          :class="['nav-btn', { active: currentTab === 'stats' }]"
          @click="currentTab = 'stats'"
        >
          {{ t("nav.stats") }}
        </button>
      </nav>

      <div class="header-right">
        <button class="header-btn" @click="showHelpModal = true" :title="t('header.helpTitle')">
          {{ t("header.help") }}
        </button>
        <button class="header-btn highlight-btn" @click="handleOfflineOrInstall" :title="t('header.offlineTitle')">
          {{ deferredInstallPrompt ? t("header.installApp") : t("header.offlineDownload") }}
        </button>
        <button
          type="button"
          class="lang-toggle"
          @click="toggleLocale"
          :title="t('header.langToggleTitle')"
          :aria-label="t('header.langToggleTitle')"
        >
          <span :class="{ 'lang-active': locale === 'de' }">DE</span>
          <span class="lang-sep">/</span>
          <span :class="{ 'lang-active': locale === 'en' }">EN</span>
        </button>
        <button class="theme-toggle" @click="toggleTheme" :title="t('header.themeTitle', { theme: currentTheme })">
          {{ currentTheme === 'dark' ? '☀️' : '🌙' }}
        </button>
      </div>
    </header>

    <!-- Compact Breadcrumb Bar in Embedded Mode -->
    <div v-else class="embedded-header">
      <div class="embed-title">
        <img :src="logoSrc" alt="Alexis" class="embed-logo" />
        <strong>{{ t("app.embedTitle") }}</strong>
        <span class="embed-sub">{{ activeCorpusTitle }} · {{ selectedVolumesSummary }}</span>
      </div>
      <div class="embed-actions">
        <button
          class="direction-toggle-btn"
          @click="toggleDirection"
          :title="t('trainer.directionTitle', { direction: directionLabel })"
        >
          <span class="direction-swap-icon">⇄</span>
          <span>{{ directionLabel }}</span>
        </button>
        <button
          :class="['shuffle-toggle-btn', { active: isShuffle }]"
          @click="toggleShuffle"
          :title="t('trainer.shuffleTitle', { mode: isShuffle ? t('trainer.shuffleModeRandom') : t('trainer.shuffleModeAlpha') })"
        >
          <span>{{ isShuffle ? t("trainer.shuffleShortRandom") : t("trainer.shuffleShortAlpha") }}</span>
        </button>
        <button class="header-btn" @click="showHelpModal = true" :title="t('header.helpShortTitle')">{{ t("header.help") }}</button>
        <button class="embed-switch-btn" @click="currentTab = currentTab === 'trainer' ? 'corpora' : 'trainer'">
          {{ currentTab === 'trainer' ? t("header.embedFilter") : t("header.embedTrainer") }}
        </button>
        <button
          type="button"
          class="lang-toggle"
          @click="toggleLocale"
          :title="t('header.langToggleTitle')"
          :aria-label="t('header.langToggleTitle')"
        >
          <span :class="{ 'lang-active': locale === 'de' }">DE</span>
          <span class="lang-sep">/</span>
          <span :class="{ 'lang-active': locale === 'en' }">EN</span>
        </button>
        <button class="theme-toggle" @click="toggleTheme" :title="t('header.themeTitle', { theme: currentTheme })">
          {{ currentTheme === 'dark' ? '☀️' : '🌙' }}
        </button>
      </div>
    </div>

    <!-- Web/PWA Update Banner -->
    <div v-if="!isTauri && pwaUpdateAvailable" class="desktop-update-banner">
      <div class="desktop-update-text">
        <strong>{{ t("update.pwaAvailable") }}</strong>
        <span>{{ t("update.pwaDetail") }}</span>
      </div>
      <div class="desktop-update-actions">
        <button class="btn-primary" @click="applyPwaUpdate">{{ t("update.reloadNow") }}</button>
      </div>
    </div>

    <!-- Desktop Auto-Update Banner (Tauri) -->
    <div
      v-if="isTauri && (desktopUpdateInstalled || (desktopUpdateInfo?.available && !desktopUpdateDismissed))"
      class="desktop-update-banner"
    >
      <div class="desktop-update-text">
        <template v-if="desktopUpdateInstalled">
          <strong>{{ t("update.installedTitle", { version: desktopUpdateVersionLabel }) }}</strong>
          <span>{{ t("update.installedDetail") }}</span>
        </template>
        <template v-else>
          <strong>{{ t("update.desktopAvailable", { version: desktopUpdateVersionLabel }) }}</strong>
          <span v-if="desktopUpdateInstalling && desktopUpdateProgress !== null">
            {{ t("update.downloadProgress", { progress: desktopUpdateProgress }) }}
          </span>
        </template>
        <span v-if="desktopUpdateError" class="desktop-update-error">
          · ⚠ {{ desktopUpdateError }}
        </span>
      </div>
      <div class="desktop-update-actions">
        <button
          v-if="desktopUpdateInstalled"
          class="btn-primary"
          @click="triggerDesktopRelaunch"
        >
          {{ t("update.relaunchNow") }}
        </button>
        <button
          v-else
          class="btn-primary"
          @click="installDesktopUpdate"
          :disabled="desktopUpdateInstalling"
        >
          {{ desktopUpdateInstalling ? (desktopUpdateProgress !== null ? t("update.installingPct", { progress: desktopUpdateProgress }) : t("update.installing")) : t("update.installNow") }}
        </button>
        <a
          :href="GITHUB_RELEASES_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-outline"
        >
          {{ t("update.releaseNotes") }}
        </a>
        <button
          v-if="!desktopUpdateInstalled"
          class="btn-link"
          @click="desktopUpdateDismissed = true"
          :disabled="desktopUpdateInstalling"
        >
          {{ t("update.later") }}
        </button>
      </div>
    </div>

    <!-- Main Content Area -->
    <main :class="['app-main', { 'app-main-wide': currentTab === 'explorer' }]">
      <!-- 1. TRAINER TAB -->
      <section v-if="currentTab === 'trainer'" class="view-trainer">
        <div class="trainer-header">
          <div class="trainer-context">
            <span class="context-corpus">{{ activeCorpusTitle }}</span>
            <span class="context-sep">/</span>
            <span class="context-volumes">{{ selectedVolumesSummary }}</span>
          </div>
          <div class="trainer-controls">
            <button
              class="direction-toggle-btn"
              @click="toggleDirection"
              :title="t('trainer.directionTitle', { direction: directionLabel })"
            >
              <span class="direction-swap-icon">⇄</span>
              <span class="direction-badge">{{ directionLabel }}</span>
            </button>
            <button
              :class="['shuffle-toggle-btn', { active: isShuffle }]"
              @click="toggleShuffle"
              :title="t('trainer.shuffleTitle', { mode: isShuffle ? t('trainer.shuffleModeRandom') : t('trainer.shuffleModeAlpha') })"
            >
              <span class="shuffle-icon">🔀</span>
              <span class="shuffle-badge">{{ isShuffle ? t("trainer.shuffleModeRandom") : t("trainer.shuffleModeAlpha") }}</span>
            </button>
            <button
              class="explorer-jump-btn"
              @click="currentTab = 'explorer'"
              :title="t('trainer.explorerJumpTitle')"
            >
              <span class="explorer-jump-icon">📋</span>
              <span class="explorer-jump-badge">{{ t("trainer.explorerJumpLabel") }}</span>
            </button>
            <div class="trainer-counter" v-if="queue.length > 0">
              {{ t("trainer.cardCounter", { current: currentIndex + 1, total: queue.length }) }}
            </div>
          </div>
        </div>

        <!-- Active Flashcard -->
        <div v-if="currentCard" class="card-container">
          <div class="study-card" :class="{ 'is-flipped': isFlipped }">
            <div class="card-top">
              <span class="box-badge">{{ t("trainer.boxLabel", { box: currentCard.box_number }) }}</span>
              <span class="volume-badge">{{ localizeVolumeTitle({ id: currentCard.volume_id, title: currentCard.volume_title }, locale) }}</span>
              <span v-if="currentCard.pos" class="pos-badge">{{ formatPos(currentCard.pos) }}</span>
              <span
                v-if="(studyDirection === 'target-to-de' || isFlipped) && (currentCard.gender || currentCard.pos === 'noun')"
                :class="['gender-badge', `gender-${(currentCard.gender || 'unknown').replace('/', '-')}`]"
              >
                {{ formatGender(currentCard.gender) }}
              </span>
              <span
                v-else-if="studyDirection === 'de-to-target' && !isFlipped && (currentCard.gender || currentCard.pos === 'noun')"
                class="gender-badge gender-prompt"
                :title="t('trainer.genderPromptTitle')"
              >
                {{ t("trainer.genderPrompt") }}
              </span>
              <span
                v-if="hindiVerbParadigm && (studyDirection === 'target-to-de' || isFlipped)"
                :class="['ne-badge-top', hindiVerbParadigm.neBadgeClass]"
                :title="hindiVerbParadigm.neExplanation"
              >
                {{ hindiVerbParadigm.neBadge }}
              </span>
            </div>

            <!-- Front Side -->
            <div class="card-front">
              <!-- Mode: Target -> DE -->
              <template v-if="studyDirection === 'target-to-de'">
                <div class="native-script-row">
                  <div :class="['native-script', activeLanguageProfile.scriptClass]">
                    {{ currentCard.lemma_native }}
                  </div>
                  <button
                    class="btn-audio-speak"
                    @click.stop="speakCurrentCard"
                    :title="t('trainer.speakTitle')"
                    :aria-label="t('trainer.speakAria')"
                  >
                    <svg class="speaker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  </button>
                </div>

                <div class="transliteration">
                  <span v-if="showTranslit">{{ currentCard.lemma_translit }}</span>
                  <button
                    class="toggle-translit-btn"
                    @click="showTranslit = !showTranslit"
                  >
                    {{ showTranslit ? t("trainer.hideTranslit") : t("trainer.showTranslit") }}
                  </button>
                </div>
              </template>

              <!-- Mode: DE -> Target -->
              <template v-else>
                <div class="de-prompt">
                  <div class="de-prompt-meanings">
                    <div
                      v-for="(def, idx) in currentCardLocalizedDefs"
                      :key="idx"
                      class="de-prompt-item"
                    >
                      {{ def.meaning }}
                      <span
                        v-if="def.lang && def.lang.toLowerCase() !== locale"
                        class="def-lang-fallback"
                      >
                        {{ def.lang.toUpperCase() }}
                      </span>
                    </div>
                  </div>
                  <div
                    v-if="currentCardLocalizedDefs.some(d => d.notes)"
                    class="de-prompt-notes"
                  >
                    {{ currentCardLocalizedDefs.filter(d => d.notes).map(d => d.notes).join(' · ') }}
                  </div>
                </div>
              </template>

              <div v-if="!isFlipped" class="card-actions-reveal">
                <button class="btn-reveal" @click="isFlipped = true">
                  {{ studyDirection === 'target-to-de' ? t("trainer.revealMeaning") : t("trainer.revealTarget", { lang: targetLangLabel }) }}
                </button>
              </div>
            </div>

            <!-- Back Side (Revealed) -->
            <div v-if="isFlipped" class="card-back">
              <!-- Mode: Target -> DE -->
              <div v-if="studyDirection === 'target-to-de'" class="definitions-list">
                <div
                  v-for="(def, idx) in currentCardLocalizedDefs"
                  :key="idx"
                  class="def-item"
                >
                  <div class="def-meaning">
                    <span
                      v-if="currentCard.gender"
                      :class="['def-gender-pill', `gender-${currentCard.gender.replace('/', '-')}`]"
                      :title="formatGender(currentCard.gender)"
                    >
                      {{ formatGenderShort(currentCard.gender) }}
                    </span>
                    <span class="def-text">{{ def.meaning }}</span>
                    <span
                      v-if="def.lang && def.lang.toLowerCase() !== locale"
                      class="def-lang-fallback"
                    >
                      {{ def.lang.toUpperCase() }}
                    </span>
                  </div>
                  <div v-if="def.notes" class="def-notes">{{ def.notes }}</div>
                </div>
              </div>

              <!-- Mode: DE -> Target -->
              <div v-else class="target-reveal-wrap">
                <div class="native-script-row">
                  <div :class="['native-script', activeLanguageProfile.scriptClass]">
                    {{ currentCard.lemma_native }}
                  </div>
                  <button
                    class="btn-audio-speak"
                    @click.stop="speakCurrentCard"
                    :title="t('trainer.speakTitle')"
                    :aria-label="t('trainer.speakAria')"
                  >
                    <svg class="speaker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  </button>
                </div>

                <div class="transliteration">
                  <span v-if="showTranslit">{{ currentCard.lemma_translit }}</span>
                  <button
                    class="toggle-translit-btn"
                    @click="showTranslit = !showTranslit"
                  >
                    {{ showTranslit ? t("trainer.hideTranslit") : t("trainer.showTranslit") }}
                  </button>
                </div>

                <div class="target-reveal-meta">
                  <span
                    v-if="currentCard.gender"
                    :class="['def-gender-pill', `gender-${currentCard.gender.replace('/', '-')}`]"
                    :title="formatGender(currentCard.gender)"
                  >
                    {{ formatGender(currentCard.gender) }}
                  </span>
                  <span class="target-reveal-de">
                    <template v-for="(def, idx) in currentCardLocalizedDefs" :key="idx">
                      <template v-if="idx > 0"> · </template>{{ def.meaning }}
                      <span
                        v-if="def.lang && def.lang.toLowerCase() !== locale"
                        class="def-lang-fallback"
                      >
                        {{ def.lang.toUpperCase() }}
                      </span>
                    </template>
                  </span>
                </div>
                <div v-if="currentCardCorpusNotes" class="def-notes">
                  {{ currentCardCorpusNotes }}
                </div>
              </div>

              <!-- Hindi Grammar Details: Noun Declension Table & Verb Paradigm -->
              <div v-if="isHindi && (hindiNounDeclension || hindiVerbParadigm)" class="grammar-section">
                <!-- Noun Declension Table -->
                <div v-if="hindiNounDeclension" class="grammar-box">
                  <div class="grammar-header" @click="toggleGrammarDrawer">
                    <div class="grammar-title">
                      <span class="grammar-icon">📖</span>
                      <span class="grammar-name">{{ hindiNounDeclension.declensionType }}</span>
                    </div>
                    <button class="grammar-toggle-btn" type="button" :title="showGrammarDrawer ? t('trainer.grammarCollapseTitle') : t('trainer.grammarExpandTitle')">
                      {{ showGrammarDrawer ? t("trainer.grammarCollapse") : t("trainer.grammarExpandDecl") }}
                    </button>
                  </div>

                  <div v-if="showGrammarDrawer" class="grammar-content">
                    <table class="declension-table">
                      <thead>
                        <tr>
                          <th>{{ t("trainer.kasus") }}</th>
                          <th>{{ t("trainer.singular") }}</th>
                          <th>{{ t("trainer.plural") }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="row in hindiNounDeclension.rows" :key="row.kasus">
                          <td class="cell-kasus">
                            <strong>{{ row.kasus }}</strong>
                            <span class="kasus-sub">{{ row.kasusHelp }}</span>
                          </td>
                          <td class="cell-form">
                            <span class="form-deva">{{ row.sgNative }}</span>
                            <span class="form-translit">{{ row.sgTranslit }}</span>
                          </td>
                          <td class="cell-form">
                            <span class="form-deva">{{ row.plNative }}</span>
                            <span class="form-translit">{{ row.plTranslit }}</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    <div class="grammar-rule-hint">
                      <strong>{{ t("trainer.grammarRuleLabel") }}</strong> {{ hindiNounDeclension.ruleExplanation }}<br>
                      <span class="hint-sub">💡 {{ hindiNounDeclension.postpositionNote }}</span>
                    </div>
                  </div>
                </div>

                <!-- Verb Paradigm & Ergative Rules -->
                <div v-if="hindiVerbParadigm" class="grammar-box">
                  <div class="grammar-header" @click="toggleGrammarDrawer">
                    <div class="grammar-title">
                      <span class="grammar-icon">⚡</span>
                      <span class="grammar-name">{{ t("trainer.verbParadigmTitle") }}</span>
                      <span :class="['ne-badge', hindiVerbParadigm.neBadgeClass]">
                        {{ hindiVerbParadigm.neBadge }}
                      </span>
                    </div>
                    <button class="grammar-toggle-btn" type="button" :title="showGrammarDrawer ? t('trainer.grammarCollapseParadigmTitle') : t('trainer.grammarExpandParadigmTitle')">
                      {{ showGrammarDrawer ? t("trainer.grammarCollapse") : t("trainer.grammarExpandVerb") }}
                    </button>
                  </div>

                  <div v-if="showGrammarDrawer" class="grammar-content">
                    <div class="ne-explanation-box">
                      <strong>{{ t("trainer.ergativeSyntax") }}</strong> {{ hindiVerbParadigm.neExplanation }}
                    </div>

                    <div class="verb-grid">
                      <div class="verb-cell">
                        <span class="verb-label">{{ t("trainer.verbStem") }}</span>
                        <span class="verb-deva">{{ hindiVerbParadigm.rootNative }}-</span>
                        <span class="verb-translit">{{ hindiVerbParadigm.rootTranslit }}-</span>
                      </div>
                      <div class="verb-cell">
                        <span class="verb-label">{{ t("trainer.verbPerf") }}</span>
                        <span class="verb-deva">{{ hindiVerbParadigm.perfNative }}</span>
                        <span class="verb-translit">{{ hindiVerbParadigm.perfTranslit }}</span>
                      </div>
                      <div class="verb-cell">
                        <span class="verb-label">{{ t("trainer.verbHabit") }}</span>
                        <span class="verb-deva">{{ hindiVerbParadigm.habitNative }}</span>
                        <span class="verb-translit">{{ hindiVerbParadigm.habitTranslit }}</span>
                      </div>
                      <div class="verb-cell">
                        <span class="verb-label">{{ t("trainer.verbFut") }}</span>
                        <span class="verb-deva">{{ hindiVerbParadigm.futNative }}</span>
                        <span class="verb-translit">{{ hindiVerbParadigm.futTranslit }}</span>
                      </div>
                      <div class="verb-cell verb-cell-wide">
                        <span class="verb-label">{{ t("trainer.verbImp") }}</span>
                        <span class="verb-deva">{{ hindiVerbParadigm.impNative }}</span>
                        <span class="verb-translit">{{ hindiVerbParadigm.impTranslit }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="currentCard.tags && currentCard.tags.length" class="card-tags">
                <span v-for="tag in currentCard.tags" :key="tag" class="tag-pill">
                  #{{ tag }}
                </span>
              </div>

              <!-- Personal Study Note (Variant B) -->
              <div class="card-user-note-box">
                <div v-if="editingCardNote" class="user-note-editor">
                  <textarea
                    ref="cardNoteInputRef"
                    v-model="cardNoteDraft"
                    rows="2"
                    :placeholder="t('trainer.notePlaceholder')"
                    @keydown="onCardNoteKeydown"
                    class="user-note-textarea"
                  ></textarea>
                  <div class="user-note-actions">
                    <span class="user-note-hint">{{ t("trainer.noteHint") }}</span>
                    <div class="user-note-btns">
                      <button type="button" class="btn-outline-xs" @click="editingCardNote = false">
                        {{ t("common.cancel") }}
                      </button>
                      <button type="button" class="btn-primary-xs" @click="saveCardNote">
                        {{ t("common.save") }}
                      </button>
                    </div>
                  </div>
                </div>
                <div v-else-if="currentCard.user_note" class="user-note-display">
                  <span class="user-note-text">📝 {{ currentCard.user_note }}</span>
                  <button
                    type="button"
                    class="btn-note-inline"
                    @click="openCardNoteEditor"
                    :title="t('trainer.editNoteTitle')"
                  >
                    {{ t("trainer.editNote") }}
                  </button>
                </div>
                <div v-else class="user-note-empty">
                  <button
                    type="button"
                    class="btn-note-inline"
                    @click="openCardNoteEditor"
                    :title="t('trainer.addNoteTitle')"
                  >
                    {{ t("trainer.addNote") }}
                  </button>
                </div>
              </div>

              <!-- Leitner 5-Box Shelf (Ort + Zielvorschau) -->
              <div class="leitner-shelf" :aria-label="t('trainer.leitnerShelfTitle')">
                <div class="leitner-shelf-head">
                  <span class="leitner-shelf-title">{{ t("trainer.leitnerShelfTitle") }}</span>
                  <span class="leitner-shelf-hint">
                    <template v-if="activeRatingPreview">
                      {{ activeRatingPreview.label }}:
                      <template v-if="activeRatingPreview.targetBox === currentCard.box_number">
                        {{ t("trainer.leitnerStay", { box: activeRatingPreview.targetBox, days: formatDaysLabel(activeRatingPreview.interval) }) }}
                      </template>
                      <template v-else>
                        {{ t("trainer.leitnerMove", { from: currentCard.box_number, to: activeRatingPreview.targetBox, days: formatDaysLabel(activeRatingPreview.interval) }) }}
                      </template>
                    </template>
                    <template v-else>
                      {{ t("trainer.leitnerIdle", { box: currentCard.box_number }) }}
                    </template>
                  </span>
                </div>
                <div class="leitner-slots-grid">
                  <div
                    v-for="slot in leitnerSlots"
                    :key="slot.box"
                    :class="[
                      'leitner-slot',
                      { 'is-current': slot.isCurrent, 'is-target': slot.isTarget },
                      slot.targetTone ? `tone-${slot.targetTone}` : '',
                    ]"
                  >
                    <div class="leitner-slot-head">
                      <span class="leitner-slot-num">{{ t("trainer.boxLabel", { box: slot.box }) }}</span>
                      <span v-if="slot.isCurrent && slot.isTarget" class="leitner-slot-state state-stay">{{ t("trainer.slotStay") }}</span>
                      <span v-else-if="slot.isTarget" class="leitner-slot-state state-target">{{ t("trainer.slotTarget") }}</span>
                      <span v-else-if="slot.isCurrent" class="leitner-slot-state state-current">{{ t("trainer.slotCurrent") }}</span>
                    </div>
                    <div class="leitner-slot-interval">{{ slot.intervalLabel }}</div>
                  </div>
                </div>
              </div>

              <!-- Rating Buttons (Leitner 1..4) -->
              <div class="rating-bar">
                <button
                  v-for="opt in ratingOptions"
                  :key="opt.rating"
                  type="button"
                  :class="['rate-btn', opt.btnClass]"
                  @click="submitRating(opt.rating)"
                  @mouseenter="hoveredRating = opt.rating"
                  @mouseleave="hoveredRating = null"
                  @focus="hoveredRating = opt.rating"
                  @blur="hoveredRating = null"
                >
                  <span class="rate-num">{{ opt.rating }}</span>
                  <span class="rate-label">{{ opt.label }}</span>
                  <span class="rate-sub">{{ opt.subLabel }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty / Finished Queue -->
        <div v-else class="empty-queue-card">
          <div class="empty-icon">✓</div>
          <h2>{{ t("trainer.emptyTitle") }}</h2>
          <p>
            {{ t("trainer.emptyBodyPrefix") }}<strong>{{ selectedVolumesSummary }}</strong>{{ t("trainer.emptyBodySuffix") }}
          </p>
          <div class="empty-actions">
            <button class="btn-primary" @click="reloadQueue(false)">
              {{ t("trainer.emptyPracticeAll") }}
            </button>
            <button class="btn-outline" @click="currentTab = 'explorer'">
              {{ t("trainer.emptyOpenExplorer") }}
            </button>
            <button class="btn-outline" @click="currentTab = 'corpora'">
              {{ t("trainer.emptySelectOther") }}
            </button>
          </div>
        </div>
      </section>

      <!-- 2. VOCABULARY EXPLORER TAB -->
      <VocabularyExplorer
        v-if="currentTab === 'explorer'"
        :corpus-id="selectedCorpusId"
        :corpus-title="activeCorpusTitle"
        :lang-code="activeLanguageProfile.code"
        :can-edit-corpora="canEditCorpora"
        :is-review-mode="isReviewMode"
        :available-corpora="corporaList"
        :volumes-list="volumesList"
        :lessons-list="lessonsList"
        :selected-volume-ids="selectedVolumeIds"
        :selected-lesson-ids="selectedLessonIds"
        @practice-selection="startSessionWithItems"
        @switch-tab="currentTab = $event as Tab"
        @entries-updated="handleEntriesUpdated"
        @corpora-updated="handleCorporaChanged"
        @open-install-info="showInstallModal = true"
      />

      <!-- 3. CORPORA & GLIEDERUNG TAB -->
      <section v-if="currentTab === 'corpora'" class="view-corpora">
        <div class="view-header">
          <h2>{{ t("corpora.title") }}</h2>
          <p class="view-desc">
            {{ t("corpora.desc") }}
          </p>
        </div>

        <div class="corpora-toolbar">
          <div class="lang-filter-bar" role="tablist" :aria-label="t('corpora.filterAria')">
            <button
              type="button"
              :class="['lang-filter-pill', { active: selectedLangFilter === 'all' }]"
              @click="selectedLangFilter = 'all'"
            >
              {{ t("corpora.allPill", { count: corporaList.length }) }}
            </button>
            <button
              v-for="langItem in corporaLanguages"
              :key="langItem.code"
              type="button"
              :class="['lang-filter-pill', { active: selectedLangFilter === langItem.code }]"
              @click="selectedLangFilter = langItem.code"
            >
              {{ langItem.label }} ({{ langItem.count }})
            </button>
          </div>
          <button
            v-if="canImportCorpora"
            type="button"
            class="btn-outline"
            @click="openCreateCorpusModal"
          >
            {{ t("corpora.newBtn") }}
          </button>
        </div>

        <div v-if="corporaError" class="dict-links-feedback error">
          ⚠ {{ corporaError }}
        </div>

        <!-- Corpus Picker -->
        <div class="corpus-selector-grid">
          <div
            v-for="corp in filteredCorporaList"
            :key="corp.id"
            :class="['corpus-card', { selected: selectedCorpusId === corp.id }]"
            @click="selectCorpus(corp.id)"
          >
            <div class="corpus-card-header">
              <span class="corpus-lang">
                {{ getLanguageLabel(corp.lang_code, locale) }} ({{ corp.lang_code.toUpperCase() }})
              </span>
              <span class="corpus-card-actions">
                <span class="corpus-script">{{ corp.script }}</span>
                <button
                  v-if="canImportCorpora && !isCanonicalCorpus(corp.id)"
                  type="button"
                  class="corpus-delete-btn"
                  @click.stop="handleDeleteCorpus(corp)"
                  :title="t('corpora.deleteTitle')"
                  :aria-label="t('corpora.deleteTitle')"
                >
                  🗑️
                </button>
              </span>
            </div>
            <h3 class="corpus-title">{{ localizeCorpusTitle(corp, locale) }}</h3>
            <p class="corpus-desc">{{ localizeCorpusDescription(corp, locale) }}</p>
            <div v-if="corp.license" class="corpus-license-row">
              <span class="corpus-license-pill">{{ localizeCorpusLicense(corp, locale) }}</span>
            </div>
          </div>
        </div>

        <!-- Volume Multi-Selection Box -->
        <div class="volume-selection-panel" v-if="volumesList.length > 0">
          <div class="panel-header">
            <h3>{{ t("corpora.volumesHeader", { title: activeCorpusTitle }) }}</h3>
            <div class="panel-header-actions">
              <span class="runtime-mode-pill">{{ runtimeModeInfo.badge }}</span>
              <button
                v-if="!canImportCorpora"
                type="button"
                class="btn-link"
                @click="showInstallModal = true"
                :title="t('corpora.customHintTitle')"
              >
                {{ t("corpora.customHintBtn") }}
              </button>
              <label v-if="canImportCorpora" class="btn-link upload-label">
                <input
                  ref="tsvFileInput"
                  type="file"
                  accept=".tsv,.txt,.csv"
                  @change="handleFileUpload"
                  style="display:none"
                />
                {{ t("corpora.importTsv") }}
              </label>
              <button class="btn-link" @click="selectAllVolumes">{{ t("corpora.selectAllVolumes") }}</button>
              <button class="btn-link" @click="selectedVolumeIds = []">{{ t("corpora.clearVolumes") }}</button>
            </div>
          </div>
          <div v-if="importNotice" class="import-notice-banner">
            ✓ {{ importNotice }}
          </div>
          <div
            v-if="activeCorpus && (activeCorpusLicense || activeCorpusAttribution || isSafeHttpUrl(activeCorpus.source_url))"
            class="corpus-attribution-bar"
          >
            <span v-if="activeCorpusLicense">
              <strong>{{ t("corpora.licenseLabel") }}:</strong> {{ activeCorpusLicense }}
            </span>
            <span v-if="activeCorpusAttribution">
              <strong>{{ t("corpora.sourceLabel") }}:</strong> {{ activeCorpusAttribution }}
            </span>
            <a
              v-if="isSafeHttpUrl(activeCorpus.source_url)"
              :href="activeCorpus.source_url"
              target="_blank"
              rel="noopener noreferrer"
              class="dict-link"
            >
              {{ activeCorpus.source_url }}
            </a>
          </div>

          <div class="volumes-grid">
            <label
              v-for="vol in volumesList"
              :key="vol.id"
              :class="['volume-checkbox-card', { checked: selectedVolumeIds.includes(vol.id) }]"
            >
              <input
                type="checkbox"
                :value="vol.id"
                v-model="selectedVolumeIds"
              />
              <div class="vol-info">
                <span class="vol-title">{{ localizeVolumeTitle(vol, locale) }}</span>
                <span class="vol-meta">
                  <span v-if="vol.entry_count !== undefined" class="vol-count">{{ t("common.entriesCount", { count: vol.entry_count }) }}</span>
                  <span v-if="vol.level" class="vol-level"> · {{ localizeVolumeLevel(vol.level, locale) }}</span>
                </span>
              </div>
            </label>
          </div>

          <!-- Lessons Filter Subpanel -->
          <div class="lessons-subpanel" v-if="filteredLessons.length > 0">
            <div class="subpanel-header">
              <h4>{{ t("corpora.lessonsSubheader") }}</h4>
              <div class="panel-header-actions">
                <button
                  class="btn-link"
                  @click="selectedLessonIds = filteredLessons.map((l) => l.id)"
                >
                  {{ t("corpora.allLessons") }}
                </button>
                <button
                  class="btn-link"
                  @click="selectedLessonIds = []"
                >
                  {{ t("corpora.resetLessons") }}
                </button>
                <button
                  class="btn-link highlight-action"
                  @click="exportSelectedLessonsTSV"
                  :disabled="selectedLessonIds.length === 0"
                  :title="t('corpora.exportSelectedTsvTitle')"
                >
                  {{ t("corpora.exportSelectedTsv") }}
                </button>
              </div>
            </div>

            <div
              v-for="group in groupedFilteredLessons"
              :key="group.volumeId"
              class="lesson-volume-group"
            >
              <div
                v-if="groupedFilteredLessons.length > 1"
                class="lesson-volume-group-header"
              >
                <span class="lesson-volume-group-title">{{ group.title }}</span>
                <span v-if="group.level" class="lesson-volume-group-level">{{ group.level }}</span>
              </div>

              <div class="lessons-grid">
                <div
                  v-for="les in group.lessons"
                  :key="les.id"
                  :class="['lesson-checkbox-card', { checked: selectedLessonIds.includes(les.id) }]"
                >
                  <label class="les-checkbox-wrap">
                    <input
                      type="checkbox"
                      :value="les.id"
                      v-model="selectedLessonIds"
                    />
                    <div class="les-info">
                      <span class="les-title">
                        {{ localizeLessonTitle(les.title, locale) }}
                      </span>
                      <span v-if="les.entry_count !== undefined" class="les-count"
                        >{{ t("common.entriesCount", { count: les.entry_count }) }}</span
                      >
                    </div>
                  </label>
                  <button
                    type="button"
                    class="btn-tsv-export"
                    @click.stop="exportSingleLessonTSV(les)"
                    :title="t('corpora.exportSingleTsvTitle')"
                    :aria-label="`${localizeLessonTitle(les.title, locale)} — ${t('corpora.exportSingleTsvTitle')}`"
                  >
                    📥 TSV
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="filter-options">
            <label class="checkbox-inline">
              <input type="checkbox" v-model="dueOnly" />
              <span>{{ t("corpora.dueOnlyCheckbox") }}</span>
            </label>
            <label class="checkbox-inline">
              <input type="checkbox" :checked="isShuffle" @change="toggleShuffle" />
              <span>{{ t("corpora.shuffleCheckbox") }}</span>
            </label>
          </div>

          <div class="start-session-bar">
            <button
              class="btn-primary start-btn"
              :disabled="selectedVolumeIds.length === 0"
              @click="startSessionWithSelectedVolumes"
            >
              {{ t("corpora.startSessionBtn", { count: selectedVolumeIds.length }) }}
            </button>
            <button
              class="btn-outline explorer-quick-btn"
              :disabled="selectedVolumeIds.length === 0"
              @click="currentTab = 'explorer'"
            >
              {{ t("corpora.openExplorerBtn") }}
            </button>
          </div>
        </div>
      </section>

      <!-- 3. DICTIONARY TAB -->
      <section v-if="currentTab === 'dictionary'" class="view-dictionary">
        <div class="view-header">
          <h2>{{ activeDictProfile.dictionary.title }}</h2>
          <p class="view-desc">{{ activeDictProfile.dictionary.subtitle }}</p>
        </div>

        <div class="dict-controls-row">
          <div class="dict-provider-switch" role="tablist" :aria-label="t('dict.providerAria')">
            <button
              v-for="prof in languageProfiles"
              :key="prof.code"
              :class="['dict-provider-btn', { active: dictLang === prof.code }]"
              @click="selectDictLang(prof.code)"
            >
              {{ prof.dictionary.tabLabel }}
            </button>
          </div>

          <div class="dict-translit-row-right">
            <div
              v-if="activeDictProfile.inputModes.length > 0"
              class="dict-translit-bar"
              role="group"
              :aria-label="t('dict.translitAria')"
            >
              <button
                v-for="mode in activeDictProfile.inputModes"
                :key="mode.id"
                type="button"
                class="dict-translit-btn"
                @mousedown.prevent
                @click="toggleDictTransliteration(mode)"
                :title="mode.title"
              >
                <span :class="mode.tagClass">{{ mode.label }}</span>
                <span class="translit-arrow" aria-hidden="true">⇄</span>
                <span :class="['translit-tag-native', activeDictProfile.scriptClass]">{{ mode.nativeTag }}</span>
                <span class="translit-kbd">{{ mode.shortcutHint }}</span>
              </button>
            </div>

            <button
              type="button"
              :class="['dict-provider-btn', { active: dictLinksEditorOpen }]"
              :title="t('dict.manageLinksTitle')"
              @click="toggleDictLinksEditor"
            >
              {{ t("dict.manageLinksBtn", { count: enabledDictLinksCount }) }}
            </button>
          </div>
        </div>

        <div class="dict-search-box">
          <input
            ref="dictInputRef"
            type="text"
            v-model="dictQuery"
            :placeholder="activeDictProfile.dictionary.placeholder"
            @keyup.enter="performDictSearch"
            @keydown="onDictInputKeydown"
            class="dict-input"
          />
          <button class="btn-primary" @click="performDictSearch" :disabled="dictLoading">
            {{ dictLoading ? t("dict.searchingBtn") : t("dict.searchBtn") }}
          </button>
        </div>

        <div v-if="dictLinksEditorOpen" class="dict-links-panel">
          <div class="dict-links-panel-head">
            <h4>{{ t("dict.linksPanelTitle", { lang: activeDictProfile.label }) }}</h4>
            <div class="dict-links-panel-actions">
              <button type="button" class="btn-outline dict-links-action-btn" @click="addDraftDictLink">
                {{ t("dict.addLinkBtn") }}
              </button>
              <button
                type="button"
                class="btn-outline dict-links-action-btn"
                :disabled="!isDictLangCustomized"
                @click="handleResetDictLinks"
              >
                {{ t("dict.resetLinksBtn") }}
              </button>
              <button
                type="button"
                class="btn-outline dict-links-action-btn"
                :aria-label="t('common.close')"
                @click="closeDictLinksEditor"
              >
                ✕
              </button>
            </div>
          </div>

          <div class="dict-links-placeholders">
            <span>{{ t("dict.linksHint") }}</span>
            <code
              v-for="ph in activeDictPlaceholders"
              :key="ph"
              class="dict-placeholder-chip"
            >{{ ph }}</code>
            <span class="dict-links-static-note">{{ t("dict.linksStaticNote") }}</span>
          </div>

          <p v-if="dictLang === 'sa'" class="dict-links-inline-note">
            {{ t("dict.linksInlineNoteSa") }}
          </p>

          <div v-if="dictLinksError" class="dict-links-feedback error">
            ⚠ {{ dictLinksError }}
          </div>
          <div v-else-if="dictLinksNotice" class="dict-links-feedback success">
            ✓ {{ dictLinksNotice }}
          </div>

          <div v-if="dictLinkDrafts.length === 0" class="dict-links-empty">
            {{ t("dict.linksEmpty") }}
          </div>

          <div v-else class="dict-links-list">
            <div v-for="(draft, idx) in dictLinkDrafts" :key="draft.id" class="dict-link-row">
              <input
                v-model="draft.enabled"
                type="checkbox"
                class="dict-link-check"
                :aria-label="t('dict.linkEnabledAria')"
              />
              <input
                v-model="draft.label"
                type="text"
                class="dict-link-input-label"
                :placeholder="t('dict.linkLabelPlaceholder')"
              />
              <input
                v-model="draft.urlTemplate"
                type="text"
                :class="[
                  'dict-link-input-url',
                  {
                    'is-invalid':
                      Boolean(draft.urlTemplate.trim()) &&
                      !isValidDictionaryUrlTemplate(draft.urlTemplate),
                  },
                ]"
                :placeholder="t('dict.linkUrlPlaceholder')"
              />
              <a
                v-if="getDraftTestUrl(draft.urlTemplate)"
                :href="getDraftTestUrl(draft.urlTemplate)!"
                target="_blank"
                rel="noopener"
                referrerpolicy="origin"
                class="btn-outline dict-link-icon-btn"
                :title="t('dict.testLinkTitle')"
              >
                ↗
              </a>
              <span
                v-else
                class="btn-outline dict-link-icon-btn disabled"
                :title="t('dict.testLinkTitle')"
                aria-disabled="true"
              >
                ↗
              </span>
              <button
                type="button"
                class="btn-outline dict-link-icon-btn"
                :title="t('dict.deleteLinkTitle')"
                @click="removeDraftDictLink(idx)"
              >
                🗑
              </button>
            </div>
          </div>

          <div class="dict-links-panel-foot">
            <button type="button" class="btn-primary" @click="saveDraftDictLinks">
              {{ t("common.save") }}
            </button>
            <button type="button" class="btn-outline" @click="closeDictLinksEditor">
              {{ t("common.cancel") }}
            </button>
          </div>
        </div>

        <div v-if="dictResults.length" class="dict-results">
          <div v-for="(res, idx) in dictResults" :key="idx" class="dict-card">
            <div class="dict-head">
              <h3>
                <span :class="activeDictProfile.scriptClass">{{ res.headword }}</span>
                <span v-if="res.transliteration" class="dict-translit">({{ res.transliteration }})</span>
              </h3>
              <span class="dict-source">{{ res.source }}</span>
            </div>
            <div class="dict-body">
              <p v-for="(def, dIdx) in res.definitions" :key="dIdx" class="dict-def">
                {{ def }}
              </p>
            </div>
            <div v-if="res.externalLinks?.length" class="dict-foot">
              <a
                v-for="(link, lIdx) in res.externalLinks"
                :key="lIdx"
                :href="link.url"
                target="_blank"
                rel="noopener"
                referrerpolicy="origin"
                :title="link.title"
                class="dict-link"
              >
                {{ link.label }}
              </a>
            </div>
            <div v-else-if="res.externalUrl" class="dict-foot">
              <a :href="res.externalUrl" target="_blank" rel="noopener" referrerpolicy="origin" class="dict-link">
                {{ res.externalLabel || t("dict.openExternal") }}
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. STATS TAB -->
      <section v-if="currentTab === 'stats'" class="view-stats">
        <div class="view-header">
          <h2>{{ t("stats.title") }}</h2>
          <p class="view-desc">
            {{ t("stats.desc", { title: activeCorpusTitle }) }}
          </p>
        </div>

        <template v-if="deckStats">
          <div class="stats-kpi-grid">
            <div class="stat-card">
              <span class="stat-val">{{ deckStats.total_entries }}</span>
              <span class="stat-lbl">{{ t("stats.totalEntries") }}</span>
            </div>
            <div class="stat-card highlight">
              <span class="stat-val">{{ deckStats.due_today }}</span>
              <span class="stat-lbl">{{ t("stats.dueToday") }}</span>
            </div>
          </div>

          <h3 class="stats-subhead">{{ t("stats.boxesSubhead") }}</h3>
          <div class="stats-boxes-grid">
            <div
              v-for="b in statsBoxCards"
              :key="b.title"
              class="stat-card stat-box-card"
            >
              <span class="stat-box-title">{{ b.title }}</span>
              <span class="stat-val">{{ b.count }}</span>
              <span class="stat-lbl">{{ b.stage }}</span>
              <span class="stat-sub">{{ t("stats.intervalPrefix", { interval: b.interval }) }}</span>
            </div>
          </div>
        </template>

        <BackupMeccano
          :summary="lastBackupSummary"
          :notice="backupStatusNotice"
          :error="backupStatusError"
          @backup="downloadStudyBackup"
          @restore="handleBackupRestoreUpload"
        />
      </section>
    </main>

    <!-- HILFE MODAL (Vollständiges Offline-Benutzerhandbuch mit VitePress-Layout) -->
    <div v-if="showHelpModal" class="modal-backdrop" @click.self="showHelpModal = false">
      <div class="modal-box help-modal-doc">
        <div class="doc-header">
          <div class="doc-header-title">
            <span class="doc-badge">DOCS</span>
            <h3>{{ t("help.modalTitle") }}</h3>
          </div>
          <button class="modal-close-btn" @click="showHelpModal = false" :title="t('common.closeEsc')">✕</button>
        </div>

        <div class="doc-layout">
          <!-- Linke VitePress-Seitenleiste -->
          <aside class="doc-sidebar" aria-label="Handbuch-Navigation">
            <div class="doc-sidebar-group">
              <span class="doc-group-title">{{ t("help.toc") }}</span>
              <ul class="doc-nav-list">
                <li
                  v-for="sec in helpSections"
                  :key="sec.id"
                  :class="['doc-nav-item', { active: activeHelpSection === sec.id }]"
                >
                  <button
                    class="doc-nav-btn"
                    type="button"
                    @click="selectHelpSection(sec.id)"
                  >
                    <span class="doc-nav-num">{{ sec.num }}</span>
                    <span class="doc-nav-label">{{ sec.title.replace(/^\d+\.\s*/, '') }}</span>
                  </button>
                </li>
              </ul>
            </div>
            <div class="doc-sidebar-footer">
              <span class="doc-version-tag">Alexis v{{ appVersion }} · Local-First</span>
            </div>
          </aside>

          <!-- Rechter Lesebereich -->
          <article class="doc-content" role="region" :aria-label="t('help.modalTitle')">
            <!-- Kapitel 1 -->
            <section v-show="activeHelpSection === 'sec-1'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 1 · Architecture</div>
                <h4>1. Philosophy & Architecture: Data Sovereignty (Local-First)</h4>
                <p class="modal-text">
                  Alexis follows the <strong>Zero-Config Local-First</strong> principle and cleanly separates the read-only server from your private device storage:
                </p>
                <div class="doc-callout">
                  <strong>Core Security & Privacy Guarantee:</strong>
                  No learner needs an account, and no personal study statistics ever leave your device.
                </div>
                <ul class="help-list">
                  <li><strong>Use Case 1 — Browser Server View:</strong> Practice directly online with the curated reference vocabulary (master data read-only; editing and audit tools disabled). Your Leitner progress (Boxes 1–5) and notes are stored locally in browser <code>IndexedDB</code>.</li>
                  <li><strong>Use Case 2 — Installed Web App (PWA) for Offline Study & Custom Edits:</strong> Install Alexis from your browser for complete offline access. Online dictionary audit, single-word editor, custom corpora, and TSV import are unlocked locally in <code>IndexedDB</code>; app updates do not overwrite your edits <em>(regular <code>.json</code> backups recommended)</em>.</li>
                  <li><strong>Use Case 3 — Desktop App (macOS, Windows, Linux):</strong> Install the standalone <a :href="GITHUB_RELEASES_URL" target="_blank" rel="noopener noreferrer" class="dict-link">Desktop App</a> to keep all corpora, edits, and TSV imports permanently in a local <code>SQLite</code> database on disk.</li>
                  <li><strong>Read-Only Static Web Origin:</strong> The hosted web app on <code>docs.birchville.org/alexis/</code> serves static code and canonical starter corpora only; no external user can mutate server files.</li>
                  <li><strong>100% Local Persistence:</strong> Study progress, intervals, and personal notes remain exclusively on your device with zero server uploads.</li>
                  <li><strong>Seamless App Updates:</strong> Connected PWAs update code and canonical lessons automatically while preserving personal study progress.</li>
                  <li><strong>Sovereign Export:</strong> Export any filtered selection or lesson anytime as clean UTF-8 <code>.tsv</code> or full <code>.json</code> backup.</li>
                </ul>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 1 · Architektur</div>
                <h4>1. Philosophie & Architektur: Datensouveränität (Local-First)</h4>
                <p class="modal-text">
                  Alexis folgt dem Prinzip <strong>Zero-Config Local-First</strong> und trennt strikt zwischen dem schreibgeschützten Server und Ihrem privaten Gerätespeicher:
                </p>
                <div class="doc-callout">
                  <strong>Zentrales Sicherheits- und Architekturversprechen:</strong>
                  Kein Lernender benötigt einen Account, und keine persönlichen Lernstatistiken verlassen jemals Ihr Gerät.
                </div>
                <ul class="help-list">
                  <li><strong>Use Case 1 — Reiner Online-Betrieb im Browser (Server-Ansicht):</strong> Du übst direkt im Browser mit dem vorgegebenen, kuratierten Standard-Wortschatz vom Server (Stammdaten schreibgeschützt; Prüf- und Editierfunktionen am Wortschatz ausgeschaltet). Dein persönlicher Lernfortschritt (Leitner-Boxen 1–5) und deine Notizen werden lokal in deinem Browser (<code>IndexedDB</code>) gespeichert.</li>
                  <li><strong>Use Case 2 — Installierte Web-App (PWA) für Offline-Lernen &amp; individuelle Anpassungen:</strong> Du installierst Alexis aus dem Browser heraus als App-Fenster und kannst komplett offline lernen. Für diesen individuellen Datensatz sind Online-Prüfung, Einzelwort-Editor und TSV-Import lokal in <code>IndexedDB</code> freigeschaltet; offizielle Updates überschreiben deine Änderungen nicht <em>(regelmässiges <code>.json</code>-Backup empfohlen)</em>.</li>
                  <li><strong>Use Case 3 — Desktop-Applikation (macOS, Windows, Linux) für dauerhafte Eigenbestände:</strong> Du lädst und installierst die eigenständige <a :href="GITHUB_RELEASES_URL" target="_blank" rel="noopener noreferrer" class="dict-link">Desktop-App</a>. Sie speichert alle Daten, Korrekturen und eigene Wortlisten (<code>.tsv</code>) dauerhaft in einer lokalen <code>SQLite</code>-Datenbank auf der Festplatte.</li>
                  <li><strong>Der Server als schreibgeschützte Basis (Read-Only):</strong> Die auf <code>docs.birchville.org/alexis/</code> bereitgestellte Web-App liefert den Programmcode und die kuratierten Kern-Wörterbücher (<em>Hindi-Grundwortschatz</em>, <em>Sanskritkurs Alois Payer</em>, <em>Altgriechisch-Grundwortschatz</em>). Da GitHub Pages ein rein statischer Webserver ohne Schreib-API ist, kann kein externer Nutzer Dateien auf dem Server verändern.</li>
                  <li><strong>100 % lokale Datenhaltung:</strong> Lernstände, Box-Zuordnungen und Fälligkeitsdaten werden ausschliesslich lokal im Browser (<code>IndexedDB</code> / <code>localStorage</code>) bzw. in der Desktop-App (<code>SQLite</code>) gespeichert. Es findet keinerlei Upload persönlicher Lerndaten auf einen Server statt.</li>
                  <li><strong>Automatische App-Updates ohne Datenverlust:</strong> Bei Internetverbindung aktualisiert die PWA im Hintergrund automatisch den Programmcode und neue Lektionen der Basis-Korpora. Ihre lokalen Lernfortschritte bleiben davon unberührt erhalten.</li>
                  <li><strong>Souveräner Export:</strong> Sie können einzelne Lektionen oder gefilterte Auswahlen jederzeit über <em>„📥 TSV exportieren“</em> als saubere Textdatei für eigene Notizen oder zur Weitergabe sichern.</li>
                </ul>
              </template>

              <BackupMeccano
                :summary="lastBackupSummary"
                :notice="backupStatusNotice"
                :error="backupStatusError"
                @backup="downloadStudyBackup"
                @restore="handleBackupRestoreUpload"
              />
            </section>

            <!-- Kapitel 2 -->
            <section v-show="activeHelpSection === 'sec-2'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 2 · Pedagogy</div>
                <h4>2. The 5-Box Leitner System & 4 Rating Keys</h4>
                <p class="modal-text">
                  Every new word starts in Box 1 and advances step-by-step across fixed, predictable review intervals:
                </p>
                <table class="help-table">
                  <thead>
                    <tr>
                      <th>Box</th>
                      <th>Status</th>
                      <th>Interval</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><strong>Box 1</strong></td><td>New / Again</td><td><strong>1 day</strong></td><td>Review daily until recall is solid.</td></tr>
                    <tr><td><strong>Box 2</strong></td><td>First recall</td><td><strong>3 days</strong></td><td>Recalled correctly at least once.</td></tr>
                    <tr><td><strong>Box 3</strong></td><td>Consolidation</td><td><strong>7 days</strong></td><td>Transition to medium-term memory.</td></tr>
                    <tr><td><strong>Box 4</strong></td><td>Deepening</td><td><strong>14 days</strong></td><td>High recall stability.</td></tr>
                    <tr><td><strong>Box 5</strong></td><td>Long-term memory</td><td><strong>30 days</strong></td><td>Permanently anchored.</td></tr>
                  </tbody>
                </table>
                <p class="modal-text">
                  The <strong>5-Box Shelf</strong> above the 4 rating buttons highlights the current box and previews the target box + wait time on hover.
                </p>
                <ul class="help-list">
                  <li><strong>Key 1 (Again):</strong> Resets immediately to <strong>Box 1</strong> (interval: 1 day).</li>
                  <li><strong>Key 2 (Hard):</strong> Keeps card in current box (interval: 1 day).</li>
                  <li><strong>Key 3 (Good / 2× Space):</strong> Advances by <strong>+1 box</strong> (e.g. Box 1 ➔ Box 2: 3 days).</li>
                  <li><strong>Key 4 (Easy):</strong> Advances by <strong>+1 box with bonus interval</strong> (e.g. Box 1 ➔ Box 2: 5 days).</li>
                </ul>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 2 · Didaktik</div>
                <h4>2. Das 5-Fächer-Leitner-Prinzip & die 4 Bewertungstasten</h4>
                <p class="modal-text">
                  Jede neue Vokabel startet in Box 1 und wandert bei Lernerfolg schrittweise in höhere Boxen mit festen, berechenbaren Zeitintervallen:
                </p>
                <table class="help-table">
                  <thead>
                    <tr>
                      <th>Box</th>
                      <th>Status</th>
                      <th>Wiederholung</th>
                      <th>Funktion</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><strong>Box 1</strong></td><td>Neu / Nochmal</td><td><strong>1 Tag</strong></td><td>Täglich üben, bis der Abruf sitzt.</td></tr>
                    <tr><td><strong>Box 2</strong></td><td>Erster Lernerfolg</td><td><strong>3 Tage</strong></td><td>Mindestens einmal richtig gewusst.</td></tr>
                    <tr><td><strong>Box 3</strong></td><td>Festigung</td><td><strong>7 Tage</strong></td><td>Übergang ins mittelfristige Gedächtnis.</td></tr>
                    <tr><td><strong>Box 4</strong></td><td>Vertiefung</td><td><strong>14 Tage</strong></td><td>Hohe Abrufsicherheit.</td></tr>
                    <tr><td><strong>Box 5</strong></td><td>Langzeitgedächtnis</td><td><strong>30 Tage</strong></td><td>Dauerhaft verankert.</td></tr>
                  </tbody>
                </table>
                <p class="modal-text">
                  Die <strong>5-Fächer-Leiste</strong> über den 4 Bewertungstasten markiert die aktuelle Box und zeigt beim Überfahren einer Taste vorab das Zielfach samt Wartezeit.
                </p>
                <ul class="help-list">
                  <li><strong>Taste 1 (Nochmal):</strong> Die Karte fällt sofort auf <strong>Box 1</strong> zurück (Intervall: 1 Tag).</li>
                  <li><strong>Taste 2 (Schwer):</strong> Die Karte bleibt in der aktuellen Box (Intervall: 1 Tag).</li>
                  <li><strong>Taste 3 (Gut / 2x Leertaste):</strong> Die Karte steigt um <strong>+1 Box auf</strong> (z.B. Box 1 ➔ Box 2: 3 Tage).</li>
                  <li><strong>Taste 4 (Einfach):</strong> Die Karte steigt um <strong>+1 Box auf mit Bonussprung</strong> (z.B. Box 1 ➔ Box 2: 5 Tage).</li>
                </ul>
              </template>
            </section>

            <!-- Kapitel 3 -->
            <section v-show="activeHelpSection === 'sec-3'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 3 · Audio & Phonetics</div>
                <h4>3. Speech Architecture (Sanskrit Audio & Web Speech API)</h4>
                <p class="modal-text">
                  Clicking the speaker icon or pressing <code>v</code> combines bundled Sanskrit recordings with the local <strong>W3C Web Speech API</strong> (<code>window.speechSynthesis</code>):
                </p>
                <ul class="help-list">
                  <li><strong>Curated Sanskrit Audio (Payer Corpus, 880 clips):</strong> All entries of <em>Sanskritkurs — Alois Payer</em> play pre-rendered <code>.m4a</code> clips (<code>public/audio/sa/</code>) with classical Sanskrit phonetics.</li>
                  <li><strong>Offline Availability (Desktop & PWA):</strong> Bundled offline in Tauri; cacheable in one click (~5.7 MB) via <em>Offline / Download</em> in browser PWAs.</li>
                  <li><strong>Zero Cloud TTS / Zero API Keys:</strong> No vocabulary data is ever sent to third-party speech servers.</li>
                  <li><strong>Hindi, Ancient Greek & Custom Imports:</strong> Uses installed OS voices (<code>hi-IN</code> for Hindi, <code>el-GR</code> for Ancient Greek) with <code>rate = 0.88</code>.</li>
                </ul>
                <div class="doc-callout">
                  <strong>Reference & License (Sanskrit TTS):</strong> Curated Sanskrit clips were generated locally with
                  <a href="https://huggingface.co/ai4bharat/indic-parler-tts" target="_blank" rel="noopener noreferrer" class="dict-link">AI4Bharat Indic Parler-TTS</a>
                  (speaker <em>Aryan</em>, <strong>Apache-2.0</strong>).
                </div>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 3 · Audio & Phonetik</div>
                <h4>3. Technische Architektur der Sprachausgabe (Sanskrit-Audio & Web Speech API)</h4>
                <p class="modal-text">
                  Für die Vertonung der Vokabeln über das Lautsprecher-Symbol oder die Taste <code>v</code> kombiniert Alexis eingebettete Sanskrit-Aufnahmen mit dem <strong>W3C Web Speech API Standard</strong> (<code>window.speechSynthesis</code>):
                </p>
                <ul class="help-list">
                  <li><strong>Echtes Sanskrit-Audio (Payer-Korpus, 880 Einträge):</strong> Alle Einträge von <em>Sanskritkurs — Alois Payer</em> nutzen lokal vorgefertigte <code>.m4a</code>-Einzelaufnahmen (<code>public/audio/sa/</code>) mit klassischer Sanskrit-Phonetik (erhaltenes Auslaut-<code>-a</code>, Vokal-<code>ऋ</code>, Aspiraten und Ligaturen).</li>
                  <li><strong>Offline-Verfügbarkeit (Desktop &amp; Mobile-PWA):</strong> In der Tauri-Desktop-App sind alle 880 Audio-Clips direkt gebündelt und funktionieren sofort offline. Im Browser / als installierte PWA (iPhone, iPad, Android) lassen sie sich über <em>Offline / Download</em> mit einem Klick dauerhaft für den Offline-Betrieb im Browser-Cache speichern (~5,7 MB).</li>
                  <li><strong>Kein externer Cloud-TTS-Dienst / kein API-Schlüssel:</strong> Weder beim Sanskrit-Audio noch bei der Web Speech API werden Vokabeln an Drittanbieter-Server gesendet.</li>
                  <li><strong>Hindi, Altgriechisch & eigene Importe:</strong> Nutzen die lokal installierten Systemstimmen (<code>hi-IN</code> bzw. <code>el-GR</code>) mit leicht gedrosseltem Tempo (<code>rate = 0.88</code>).</li>
                </ul>
                <div class="doc-callout">
                  <strong>Referenz & Lizenz (Sanskrit-Sprachsynthese):</strong> Die eingebetteten Sanskrit-Wortaufnahmen wurden lokal mit
                  <a href="https://huggingface.co/ai4bharat/indic-parler-tts" target="_blank" rel="noopener noreferrer" class="dict-link">AI4Bharat / HuggingFace Indic Parler-TTS</a>
                  (Modell <code>ai4bharat/indic-parler-tts</code>, Sprecher <em>Aryan</em>, Lizenz: <strong>Apache-2.0</strong>) generiert.
                </div>
              </template>
            </section>

            <!-- Kapitel 4 -->
            <section v-show="activeHelpSection === 'sec-4'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 4 · Workspace</div>
                <h4>4. Vocabulary Explorer & Bidirectional Transliteration (IAST / HK / Beta Code)</h4>
                <ul class="help-list">
                  <li><strong>Vocabulary List:</strong> Filter the entire corpus by volume, lesson, Leitner box, due status, and part of speech, inspect morphology, and launch a focused practice session with one click.</li>
                  <li><strong>Smart Transliteration Search:</strong> Recognizes native script, academic IAST, Harvard-Kyoto (<code>kRSNa</code>), and Ancient Greek Beta Code (<code>lo/gos</code>) as well as accentless Greek search.</li>
                </ul>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 4 · Arbeitsbereich</div>
                <h4>4. Vokabel-Explorer & Bidirektionale Umschrift (IAST / HK / Beta-Code)</h4>
                <ul class="help-list">
                  <li><strong>Vokabelliste:</strong> Im Reiter <em>Vokabelliste</em> lässt sich der gesamte Wortschatz nach Band, Lektion, Leitner-Box, Fälligkeit und Wortart filtern, inspizieren und per Klick direkt an den Trainer übergeben.</li>
                  <li><strong>Automatische Transliterations-Suche:</strong> Das Suchfeld erkennt Eingaben in Devanāgarī, IAST, Harvard-Kyoto (<code>kRSNa</code>) sowie Altgriechisch mit/ohne Akzente oder per Beta-Code (<code>lo/gos</code>) gleichzeitig.</li>
                </ul>
              </template>
            </section>

            <!-- Kapitel 5 -->
            <section v-show="activeHelpSection === 'sec-5'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 5 · Controls</div>
                <h4>5. Grammatical Gender, Study Direction & Order</h4>
                <p class="modal-text">
                  • <strong>Grammatical Gender Badges:</strong> Nouns carry gender tags (<strong>m.</strong> = Masculine, <strong>f.</strong> = Feminine, <strong>n.</strong> = Neuter, <strong>m./f.</strong> = Common).<br>
                  • <strong>Reversible Direction (⇄ / key <code>r</code>):</strong> Switch anytime between <em>Target Language ➔ EN</em> and <em>EN ➔ Target Language</em>.<br>
                  • <strong>Ordering (🔀 / key <code>s</code>):</strong> Toggle between textbook order and random shuffle.
                </p>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 5 · Steuerung</div>
                <h4>5. Pflicht-Geschlechter, Lernrichtung & Sortierung</h4>
                <p class="modal-text">
                  • <strong>Pflicht-Geschlechter bei Substantiven:</strong> Jedes Substantiv ist mit dem grammatischen Geschlecht gekennzeichnet (<strong>m.</strong> = Maskulinum, <strong>f.</strong> = Femininum, <strong>n.</strong> = Neutrum, <strong>m./f.</strong> = zweigeschlechtlich).<br>
                  • <strong>Umkehrbare Lernrichtung (⇄ / Taste <code>r</code>):</strong> Wechselt jederzeit on-the-fly zwischen <em>Zielsprache ➔ Deutsch</em> und <em>Deutsch ➔ Zielsprache</em>, ohne doppelte Kartensätze anzulegen.<br>
                  • <strong>Sortierung (🔀 / Taste <code>s</code>):</strong> Schaltet zwischen Lehrbuch-Reihenfolge und Zufallsmischung (Shuffle) um.
                </p>
              </template>
            </section>

            <!-- Kapitel 6 -->
            <section v-show="activeHelpSection === 'sec-6'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 6 · Shortcuts</div>
                <h4>6. Keyboard Shortcuts Reference</h4>
                <table class="help-table">
                  <thead><tr><th>Key</th><th>Trainer Action</th></tr></thead>
                  <tbody>
                    <tr><td><code>Space</code> / <code>Enter</code></td><td>Reveal card (when revealed: rate “Good” +1 box)</td></tr>
                    <tr><td><code>1</code></td><td>Rate: <strong>Again</strong> (Reset to Box 1)</td></tr>
                    <tr><td><code>2</code></td><td>Rate: <strong>Hard</strong> (Stay in current box)</td></tr>
                    <tr><td><code>3</code></td><td>Rate: <strong>Good</strong> (+1 box)</td></tr>
                    <tr><td><code>4</code></td><td>Rate: <strong>Easy</strong> (+1 box with bonus interval)</td></tr>
                    <tr><td><code>v</code></td><td><strong>Listen to pronunciation</strong> (Audio / TTS)</td></tr>
                    <tr><td><code>r</code></td><td><strong>Flip direction</strong> (Target ⇄ Meaning)</td></tr>
                    <tr><td><code>s</code></td><td><strong>Toggle shuffle</strong></td></tr>
                    <tr><td><code>g</code></td><td><strong>Toggle grammar drawer</strong> (Declension / Verbs)</td></tr>
                    <tr><td><code>u</code> / <code>t</code></td><td><strong>Toggle transliteration</strong></td></tr>
                    <tr><td><code>n</code></td><td><strong>Add / edit personal note</strong> on revealed card</td></tr>
                  </tbody>
                </table>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 6 · Schnellbedienung</div>
                <h4>6. Tastaturkürzel-Referenz</h4>
                <table class="help-table">
                  <thead><tr><th>Taste</th><th>Aktion im Trainer</th></tr></thead>
                  <tbody>
                    <tr><td><code>Leertaste</code> / <code>Enter</code></td><td>Karte aufdecken (nach Aufdecken: Schnellbewertung „Gut“ +1 Box)</td></tr>
                    <tr><td><code>1</code></td><td>Bewertung: <strong>Nochmal</strong> (Rückfall auf Box 1)</td></tr>
                    <tr><td><code>2</code></td><td>Bewertung: <strong>Schwer</strong> (In aktueller Box belassen)</td></tr>
                    <tr><td><code>3</code></td><td>Bewertung: <strong>Gut</strong> (+1 Box)</td></tr>
                    <tr><td><code>4</code></td><td>Bewertung: <strong>Einfach</strong> (+1 Box mit Bonussprung)</td></tr>
                    <tr><td><code>v</code></td><td><strong>Aussprache anhören</strong> (Web Speech TTS)</td></tr>
                    <tr><td><code>r</code></td><td><strong>Lernrichtung umkehren</strong> (Zielsprache ⇄ Deutsch)</td></tr>
                    <tr><td><code>s</code></td><td><strong>Zufall / Shuffle</strong> umschalten</td></tr>
                    <tr><td><code>g</code></td><td><strong>Grammatik-Drawer</strong> (Deklination/Verben) ein-/ausklappen</td></tr>
                    <tr><td><code>u</code> / <code>t</code></td><td><strong>Umschrift (IAST)</strong> ein-/ausblenden</td></tr>
                    <tr><td><code>n</code></td><td><strong>Persönliche Notiz</strong> zur aufgedeckten Karte hinzufügen oder bearbeiten</td></tr>
                  </tbody>
                </table>
              </template>
            </section>

            <!-- Kapitel 7 -->
            <section v-show="activeHelpSection === 'sec-7'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 7 · Data Formats</div>
                <h4>7. TSV File Structure & Editorial Pipeline</h4>
                <p class="modal-text">
                  In read-only browser mode, master data edits and imports are disabled. In installed PWAs (<code>IndexedDB</code>) and the Desktop App (<code>SQLite</code>), custom TSV files can be imported into any corpus:
                </p>
                <table class="help-table">
                  <thead><tr><th>Column</th><th>Status</th><th>Example</th><th>Purpose</th></tr></thead>
                  <tbody>
                    <tr><td><code>volume</code></td><td>Optional</td><td><code>v1</code></td><td>Volume ID (creates new volume if needed).</td></tr>
                    <tr><td><code>lesson</code></td><td>Optional</td><td><code>1</code></td><td>Lesson number as integer.</td></tr>
                    <tr><td><code>native</code></td><td><strong>Required</strong></td><td><code>किताब</code></td><td>Lemma in native script (used for duplicate merging).</td></tr>
                    <tr><td><code>transliteration</code></td><td>Recommended</td><td><code>kitāb</code></td><td>Academic transliteration.</td></tr>
                    <tr><td><code>pos</code></td><td>Recommended</td><td><code>noun</code></td><td>Part of speech (<code>noun</code>, <code>verb</code>, <code>adj</code>, <code>adv</code>, <code>postp</code>, <code>prep</code>, <code>pron</code>).</td></tr>
                    <tr><td><code>gender</code></td><td><strong>Required for nouns</strong></td><td><code>f</code></td><td><code>m</code>, <code>f</code>, <code>n</code>, <code>m/f</code>, or <code>-</code>.</td></tr>
                    <tr><td><code>meaning_de</code></td><td><strong>Required</strong> (or <code>meaning_en</code>)</td><td><code>Buch</code></td><td>German meaning; any <code>meaning_&lt;lang&gt;</code> header (e.g. <code>meaning_en</code>) preserves language tags on round-trip.</td></tr>
                    <tr><td><code>meaning_en</code></td><td>Optional</td><td><code>book</code></td><td>English meaning (exported separately so language badges stay intact on re-import).</td></tr>
                    <tr><td><code>tags</code></td><td>Optional</td><td><code>school;a1</code></td><td>Semicolon-separated tags.</td></tr>
                    <tr><td><code>notes</code></td><td>Optional</td><td><code>&lt; Arab.</code></td><td>Etymology, syntax, or study notes (10th column, backward-compatible with 8/9-column TSVs).</td></tr>
                  </tbody>
                </table>
                <p class="modal-text">
                  <strong>Sample Row (Tab-separated):</strong><br>
                  <code>v1&#9;1&#9;किताब&#9;kitāb&#9;noun&#9;f&#9;Buch&#9;book&#9;schule;a1&#9;&lt; Arab.</code>
                </p>
                <p class="modal-text">
                  <strong>Minimal 3-Column Lookup TSV (for private textbooks):</strong> If your file has <code>lemma</code> (or <code>native</code>) without any <code>meaning*</code> column (plus optional <code>pos</code>, <code>tags</code>, <code>notes</code>), Alexis looks up matches locally in the open core corpus and imports meanings, transliteration, part of speech, and gender automatically:<br>
                  <code>volume&#9;lesson&#9;lemma&#9;tags&#9;notes</code><br>
                  <code>v1&#9;1&#9;λόγος&#9;ch1&#9;p. 12</code>
                </p>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 7 · Datenformate</div>
                <h4>7. Struktur der TSV-Dateien & Redaktions-Pipeline</h4>
                <p class="modal-text">
                  In der reinen Server-/Browser-Ansicht sind Einlesen, Prüfung und Editieren am Referenz-Wortschatz ausgeschaltet. In der installierten PWA (<code>IndexedDB</code>) sowie der Desktop-App (<code>SQLite</code>) lassen sich eigene TSV-Dateien importieren und Einträge lokal pflegen. Der Export pro Lektion oder Auswahl als <code>.tsv</code> steht jederzeit zur Verfügung:
                </p>
                <table class="help-table">
                  <thead><tr><th>Spaltenname</th><th>Status</th><th>Beispiel</th><th>Bedeutung / Funktion</th></tr></thead>
                  <tbody>
                    <tr><td><code>volume</code></td><td>Optional</td><td><code>v1</code></td><td>Band-Kennung (z.B. <code>v1</code>, <code>v2</code>). Legt bei neuen Werten automatisch einen neuen Band an.</td></tr>
                    <tr><td><code>lesson</code></td><td>Optional</td><td><code>1</code></td><td>Lektionsnummer als Ganzzahl (z.B. <code>1</code>, <code>2</code>). Legt bei neuen Werten eine neue Lektion an.</td></tr>
                    <tr><td><code>native</code></td><td><strong>Pflicht</strong></td><td><code>किताब</code></td><td>Wort in Nativschrift. Dient als Schlüssel zur Duplikaterkennung und Bedeutungsverschmelzung.</td></tr>
                    <tr><td><code>transliteration</code></td><td>Empfohlen</td><td><code>kitāb</code></td><td>Wissenschaftliche Umschrift (IAST / Latein).</td></tr>
                    <tr><td><code>pos</code></td><td>Empfohlen</td><td><code>noun</code></td><td>Wortart (z.B. <code>noun</code>, <code>verb</code>, <code>adj</code>, <code>adv</code>, <code>postp</code>, <code>prep</code>, <code>pron</code>).</td></tr>
                    <tr><td><code>gender</code></td><td><strong>Pflicht für Nomen</strong></td><td><code>f</code></td><td>Grammatisches Geschlecht: <code>m</code>, <code>f</code>, <code>n</code>, <code>m/f</code> oder <code>-</code>.</td></tr>
                    <tr><td><code>meaning_de</code></td><td><strong>Pflicht</strong> (oder <code>meaning_en</code>)</td><td><code>Buch</code></td><td>Deutsche Bedeutung; Spalten nach Muster <code>meaning_&lt;lang&gt;</code> (z. B. <code>meaning_en</code>) bewahren beim Re-Import die Sprachkennung.</td></tr>
                    <tr><td><code>meaning_en</code></td><td>Optional</td><td><code>book</code></td><td>Englische Bedeutung (beim Export getrennt ausgegeben, damit Sprach-Badges erhalten bleiben).</td></tr>
                    <tr><td><code>tags</code></td><td>Optional</td><td><code>schule;a1</code></td><td>Semikolon-getrennte Schlagwörter (<code>tag1;tag2</code>).</td></tr>
                    <tr><td><code>notes</code></td><td>Optional</td><td><code>&lt; Arab.; mit ko</code></td><td>Freitext-Hinweis (10. Spalte: Etymologie, Rektion oder persönliche Lernnotiz; kompatibel mit 8-/9-Spalten-TSV).</td></tr>
                  </tbody>
                </table>
                <p class="modal-text">
                  <strong>Musterzeile (Tab-getrennt):</strong><br>
                  <code>v1&#9;1&#9;किताब&#9;kitāb&#9;noun&#9;f&#9;Buch&#9;book&#9;schule;a1&#9;&lt; Arab.</code>
                </p>
                <p class="modal-text">
                  <strong>Minimale 3-Spalten-Suchliste (für eigene Lehrbücher):</strong> Enthält die Datei <code>lemma</code> (oder <code>native</code>) ohne <code>meaning*</code>-Spalte (optional mit <code>pos</code>, <code>tags</code>, <code>notes</code>), schlägt Alexis die Wörter lokal im offenen Grundstock nach und ergänzt Bedeutungen, Umschrift, Wortart und Genus automatisch:<br>
                  <code>volume&#9;lesson&#9;lemma&#9;tags&#9;notes</code><br>
                  <code>v1&#9;1&#9;λόγος&#9;lektion1&#9;S. 12</code>
                </p>
              </template>
            </section>

            <!-- Kapitel 8 -->
            <section v-show="activeHelpSection === 'sec-8'" class="doc-section">
              <template v-if="locale === 'en'">
                <div class="doc-crumb">Chapter 8 · Outlook</div>
                <h4>8. Usability Concept & Roadmap</h4>
                <table class="help-table">
                  <thead><tr><th>Aspect</th><th>Alexis Approach</th></tr></thead>
                  <tbody>
                    <tr><td><strong>Setup</strong></td><td><strong>Zero-Config Local-First:</strong> Instant browser/PWA/Desktop use, 100% offline.</td></tr>
                    <tr><td><strong>Unit Selection</strong></td><td><strong>Direct Multi-Selection:</strong> Pick any textbooks, volumes, or lessons with one click.</td></tr>
                    <tr><td><strong>Direction</strong></td><td><strong>Dynamic Inversion:</strong> Press <code>r</code> to flip direction on the fly.</td></tr>
                    <tr><td><strong>Philology</strong></td><td><strong>Built-in Linguistics:</strong> Native paradigms, transliteration converters, and online lexicon integration for Hindi, Sanskrit, and Ancient Greek.</td></tr>
                    <tr><td><strong>SRS Logic</strong></td><td><strong>5-Box Leitner:</strong> Transparent intervals (1, 3, 7, 14, 30 days) without hidden penalties.</td></tr>
                  </tbody>
                </table>
              </template>
              <template v-else>
                <div class="doc-crumb">Kapitel 8 · Ausblick</div>
                <h4>8. Usability-Konzept & Roadmap</h4>
                <table class="help-table">
                  <thead><tr><th>Aspekt</th><th>Alexis-Prinzip</th></tr></thead>
                  <tbody>
                    <tr><td><strong>Bedienung & Setup</strong></td><td><strong>Zero-Config Local-First:</strong> Sofort im Browser nutzbar, 100% offline-fähig, keine Registrierung.</td></tr>
                    <tr><td><strong>Lektionswahl</strong></td><td><strong>Direkte Multi-Selektion:</strong> Beliebige Bände und Lektionen per Klick auswählen.</td></tr>
                    <tr><td><strong>Lernrichtung</strong></td><td><strong>Dynamische Inversion:</strong> Taste <code>r</code> wechselt die Richtung on-the-fly ohne doppelte Karten.</td></tr>
                    <tr><td><strong>Philologie & Grammatik</strong></td><td><strong>Automatisierte Paradigmen:</strong> Nativ integrierte Deklinationstabellen, Verbstämme, Transliteration und Wörterbuch-Hub für Hindi, Sanskrit und Altgriechisch.</td></tr>
                    <tr><td><strong>Lernlogik</strong></td><td><strong>5-Boxen-Leitner:</strong> Transparente Intervalle (1, 3, 7, 14, 30 Tage) – stressfrei und berechenbar.</td></tr>
                  </tbody>
                </table>
              </template>
            </section>

            <!-- Kapitel 9 -->
            <section v-show="activeHelpSection === 'sec-9'" class="doc-section">
              <div class="doc-crumb">{{ locale === 'en' ? 'Chapter 9 · Updates & Release Notes' : 'Kapitel 9 · Updates & Release Notes' }}</div>
              <h4>{{ locale === 'en' ? '9. App Updates & Version History' : '9. Programm-Updates & Versionshistorie' }}</h4>
              <div class="doc-callout">
                <strong>{{ locale === 'en' ? 'Installed Version:' : 'Installierte Version:' }}</strong> <code>v{{ appVersion }}</code> ·
                <span>{{ runtimeModeInfo.badge }}</span>
              </div>
              <div v-if="isTauri" class="desktop-update-help-box">
                <p class="modal-text" v-if="desktopUpdateNotice">{{ desktopUpdateNotice }}</p>
                <p class="modal-text desktop-update-error" v-if="desktopUpdateError">⚠ {{ desktopUpdateError }}</p>
                <div class="modal-btn-row">
                  <button
                    class="btn-outline"
                    @click="runDesktopUpdateCheck(true)"
                    :disabled="desktopUpdateChecking || desktopUpdateInstalling || desktopUpdateInstalled"
                  >
                    {{ desktopUpdateChecking ? t("update.checking") : t("update.checkForUpdatesMenu") }}
                  </button>
                  <button
                    v-if="desktopUpdateInstalled"
                    class="btn-primary"
                    @click="triggerDesktopRelaunch"
                  >
                    {{ t("update.relaunchAppNow") }}
                  </button>
                  <button
                    v-else-if="desktopUpdateInfo?.available"
                    class="btn-primary"
                    @click="installDesktopUpdate"
                    :disabled="desktopUpdateInstalling"
                  >
                    {{ desktopUpdateInstalling ? (desktopUpdateProgress !== null ? t("update.installingPct", { progress: desktopUpdateProgress }) : t("update.installing")) : t("update.updateToVersion", { version: desktopUpdateVersionLabel }) }}
                  </button>
                </div>
              </div>
              <p v-else class="modal-text">
                <template v-if="locale === 'en'">
                  In browsers and installed PWAs, updates load automatically over the Service Worker when online. For Desktop builds, releases are available on <a :href="GITHUB_RELEASES_URL" target="_blank" rel="noopener noreferrer" class="dict-link">GitHub Releases</a>.
                </template>
                <template v-else>
                  Im Browser und in der installierten PWA werden Updates bei bestehender Internetverbindung automatisch über den Service Worker geladen. Für die Desktop-App sind neue Versionen über die <a :href="GITHUB_RELEASES_URL" target="_blank" rel="noopener noreferrer" class="dict-link">GitHub Releases</a> verfügbar.
                </template>
              </p>

              <h5>Release Notes</h5>
              <div class="release-notes-list">
                <div
                  v-for="rel in releaseNotesEntries"
                  :key="rel.heading"
                  class="release-note-card"
                >
                  <h6>{{ rel.heading }}</h6>
                  <ul class="help-list">
                    <li v-for="(line, idx) in rel.lines" :key="idx">{{ line }}</li>
                  </ul>
                </div>
              </div>
            </section>
          </article>
        </div>
      </div>
    </div>

    <!-- OFFLINE & DOWNLOAD MODAL -->
    <div v-if="showInstallModal" class="modal-backdrop" @click.self="showInstallModal = false">
      <div class="modal-box install-modal">
        <div class="modal-header">
          <h3>{{ t("offline.modalTitle") }}</h3>
          <button class="modal-close-btn" @click="showInstallModal = false">✕</button>
        </div>
        <div class="modal-body">
          <div class="offline-status-banner">
            <span class="status-dot green"></span>
            <div>
              <strong>{{ runtimeModeInfo.title }}</strong>
              <p>{{ runtimeModeInfo.detail }}</p>
            </div>
          </div>

          <div v-if="isTauri" class="desktop-update-modal-box">
            <h4>{{ t("offline.desktopUpdates") }}</h4>
            <p class="modal-text" v-if="desktopUpdateNotice">{{ desktopUpdateNotice }}</p>
            <p class="modal-text desktop-update-error" v-if="desktopUpdateError">⚠ {{ desktopUpdateError }}</p>
            <div class="modal-btn-row">
              <button
                class="btn-outline"
                @click="runDesktopUpdateCheck(true)"
                :disabled="desktopUpdateChecking || desktopUpdateInstalling || desktopUpdateInstalled"
              >
                {{ desktopUpdateChecking ? t("update.checking") : t("update.checkForUpdates") }}
              </button>
              <button
                v-if="desktopUpdateInstalled"
                class="btn-primary"
                @click="triggerDesktopRelaunch"
              >
                {{ t("update.relaunchAppNow") }}
              </button>
              <button
                v-else-if="desktopUpdateInfo?.available"
                class="btn-primary"
                @click="installDesktopUpdate"
                :disabled="desktopUpdateInstalling"
              >
                {{ desktopUpdateInstalling ? (desktopUpdateProgress !== null ? t("update.installingPct", { progress: desktopUpdateProgress }) : t("update.installing")) : t("update.updateToVersion", { version: desktopUpdateVersionLabel }) }}
              </button>
            </div>
          </div>

          <template v-if="locale === 'en'">
            <h4>1. Choosing the right mode (3 Use Cases)</h4>
            <p class="modal-text">
              <strong>Use Case 1 — Browser Server View:</strong> Study online with curated reference corpora (editing/auditing disabled); Leitner state and notes stay in local <code>IndexedDB</code>.
              <br><strong>Use Case 2 — Installed Web App (PWA):</strong> Full offline use; online audit, word editor, custom corpora, and TSV import are enabled in <code>IndexedDB</code> and survive app updates <em>(regular <code>.json</code> backup recommended)</em>.
              <br><strong>Use Case 3 — Desktop App (macOS, Windows, Linux):</strong> Offline-first local <code>SQLite</code> database for permanent custom corpora and edits.
            </p>
          </template>
          <template v-else>
            <h4>1. Welcher Modus passt zu meinem Anwendungsfall? (3 Use Cases)</h4>
            <p class="modal-text">
              <strong>Use Case 1 — Reiner Online-Betrieb im Browser (Server-Ansicht):</strong> Du übst online mit dem kuratierten Referenz-Wortschatz (Stammdaten schreibgeschützt; Wortschatz-Prüfung und -Editor ausgeschaltet); dein Lernfortschritt (Boxen 1–5) und persönliche Notizen liegen lokal in <code>IndexedDB</code>.
              <br><strong>Use Case 2 — Installierte Web-App (PWA) für Offline-Lernen &amp; individuelle Anpassungen:</strong> App-Fenster für kompletten Offline-Betrieb; Online-Wörterbuchprüfung, Einzelwort-Editor und TSV-Import sind lokal in <code>IndexedDB</code> freigeschaltet und bleiben bei App-Updates erhalten <em>(regelmässiges <code>.json</code>-Backup empfohlen)</em>.
              <br><strong>Use Case 3 — Desktop-Applikation (macOS, Windows, Linux) für dauerhafte Eigenbestände:</strong> Offline-Betrieb mit lokaler <code>SQLite</code>-Datenbank für dauerhafte Korrekturen, eigene TSV-Importe und unbegrenzte Offline-Wörterbücher.
            </p>
          </template>
          <div v-if="!isTauri" class="modal-btn-row">
            <a
              :href="GITHUB_RELEASES_URL"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-outline download-btn"
            >
              {{ t("offline.downloadDesktopBtn") }}
            </a>
          </div>

          <h4>{{ locale === 'en' ? '2. Install as Browser PWA' : '2. Als Browser-PWA installieren' }}</h4>
          <p class="modal-text" v-if="deferredInstallPrompt">
            {{ locale === 'en' ? 'Click below to install Alexis as a standalone desktop or mobile app:' : 'Klicke unten, um Alexis als eigenständige Desktop- oder Mobil-App zu installieren:' }}
          </p>
          <p class="modal-text" v-else>
            <template v-if="locale === 'en'">
              Alexis can be installed as a Progressive Web App (PWA) directly onto your Desktop or Home Screen:
              <br>• <strong>Chrome / Edge:</strong> Click the install icon in the right side of the address bar.
              <br>• <strong>Safari (iOS / macOS):</strong> Open the Share menu -> <em>“Add to Home Screen”</em> or <em>“Add to Dock”</em>.
            </template>
            <template v-else>
              Alexis kann als Progressive Web App (PWA) direkt zum Desktop oder Home-Bildschirm hinzugefügt werden:
              <br>• <strong>Chrome / Edge:</strong> Klicke rechts oben in der Adressleiste auf das Installations-Icon.
              <br>• <strong>Safari (iOS / macOS):</strong> Im Menü auf <em>„Teilen“</em> -> <em>„Zum Home-Bildschirm hinzufügen“</em> bzw. <em>„Zum Dock hinzufügen“</em>.
            </template>
          </p>
          <div v-if="deferredInstallPrompt" class="modal-btn-row">
            <button class="btn-primary" @click="triggerPwaInstall">
              {{ t("offline.installPwaBtn") }}
            </button>
          </div>

          <div v-if="!isTauri && audioCacheStatus.supported" class="pwa-audio-cache-box">
            <h4>{{ t("offline.audioCacheTitle") }}</h4>
            <p class="modal-text">
              <template v-if="locale === 'en'">
                Status: <strong>{{ audioCacheStatus.cached }} / {{ audioCacheStatus.total }}</strong> Sanskrit audio clips (<code>~5.7 MB</code>) cached offline.
              </template>
              <template v-else>
                Status: <strong>{{ audioCacheStatus.cached }} / {{ audioCacheStatus.total }}</strong> Sanskrit-Wortaufnahmen (<code>~5,7 MB</code>) offline zwischengespeichert.
              </template>
            </p>
            <p class="modal-text pwa-audio-notice" v-if="audioCacheNotice">{{ audioCacheNotice }}</p>
            <div class="modal-btn-row pwa-audio-actions">
              <button
                v-if="!audioCaching"
                class="btn-outline"
                @click="downloadAllSanskritAudio"
              >
                {{ audioCacheStatus.cached >= audioCacheStatus.total ? t("offline.audioCacheCheck") : t("offline.audioCacheSave") }}
              </button>
              <button
                v-else
                class="btn-outline"
                @click="cancelSanskritAudioDownload"
              >
                {{ t("offline.audioCacheCancel", { cached: audioCacheStatus.cached, total: audioCacheStatus.total }) }}
              </button>
              <button
                v-if="audioCacheStatus.cached > 0 && !audioCaching"
                class="btn-outline"
                @click="removeSanskritAudioCache"
              >
                {{ t("offline.audioCacheClear") }}
              </button>
            </div>
          </div>

          <h4>{{ locale === 'en' ? '3. Local Vocabulary Data & Backups' : '3. Lokale Vokabeldaten & Backups' }}</h4>
          <p class="modal-text">
            {{ locale === 'en' ? 'Save your personal study progress (including notes and custom edits) or export the active corpus:' : 'Sichere deinen persönlichen Lernstand (inkl. Notizen und lokaler Anpassungen) oder exportiere das aktive Korpus:' }}
          </p>
          <BackupMeccano
            :title="t('backup.statusTitle')"
            :summary="lastBackupSummary"
            :notice="backupStatusNotice"
            :error="backupStatusError"
            actions-grid
            @backup="downloadStudyBackup"
            @restore="handleBackupRestoreUpload"
          >
            <template #extra-actions>
              <button class="btn-outline download-btn" @click="downloadActiveCorpus">
                {{ t("offline.downloadActiveCorpus", { corpus: selectedCorpusId }) }}
              </button>
              <button class="btn-outline download-btn" @click="exportSelectedLessonsTSV">
                {{ t("offline.exportSelectionTsv") }}
              </button>
            </template>
          </BackupMeccano>
        </div>
      </div>
    </div>

    <!-- Create Custom Corpus Modal -->
    <div v-if="showCreateCorpusModal" class="modal-backdrop" @click.self="showCreateCorpusModal = false">
      <div class="modal-box install-modal">
        <div class="modal-header">
          <h3>{{ t("createCorpus.title") }}</h3>
          <button class="modal-close-btn" @click="showCreateCorpusModal = false">✕</button>
        </div>
        <div class="modal-body">
          <p v-if="createCorpusError" class="modal-text desktop-update-error">⚠ {{ createCorpusError }}</p>
          <div class="create-corpus-form">
            <label class="form-field">
              <span>{{ t("createCorpus.langLabel") }}</span>
              <select v-model="newCorpusLangCode" class="form-input">
                <option
                  v-for="prof in languageProfiles"
                  :key="prof.code"
                  :value="prof.code"
                >
                  {{ prof.label }} ({{ prof.code.toUpperCase() }} · {{ prof.script }})
                </option>
              </select>
            </label>
            <label class="form-field">
              <span>{{ t("createCorpus.titleLabel") }}</span>
              <input
                v-model="newCorpusTitle"
                type="text"
                class="form-input"
                :placeholder="t('createCorpus.titlePlaceholder')"
                @keyup.enter="submitCreateCorpus"
              />
            </label>
            <label class="form-field">
              <span>{{ t("createCorpus.volumeLabel") }}</span>
              <input
                v-model="newCorpusVolumeTitle"
                type="text"
                class="form-input"
                :placeholder="t('createCorpus.volumePlaceholder')"
                @keyup.enter="submitCreateCorpus"
              />
            </label>
            <label class="form-field">
              <span>{{ t("createCorpus.descLabel") }}</span>
              <input
                v-model="newCorpusDescription"
                type="text"
                class="form-input"
                :placeholder="t('createCorpus.descPlaceholder')"
                @keyup.enter="submitCreateCorpus"
              />
            </label>
          </div>
          <div class="modal-btn-row">
            <button
              type="button"
              class="btn-primary"
              :disabled="creatingCorpus"
              @click="submitCreateCorpus"
            >
              {{ creatingCorpus ? t("createCorpus.creating") : t("createCorpus.submitBtn") }}
            </button>
            <button
              type="button"
              class="btn-outline"
              @click="showCreateCorpusModal = false"
            >
              {{ t("common.cancel") }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 3-Column Lookup TSV Import Modal -->
    <div v-if="lookupImportModal" class="modal-backdrop" @click.self="closeLookupImportModal">
      <div class="modal-box">
        <div class="modal-header">
          <h3>{{ t("lookupImport.title") }}</h3>
          <button type="button" class="modal-close-btn" @click="closeLookupImportModal">✕</button>
        </div>
        <div class="modal-body">
          <p class="modal-text">
            {{ t("lookupImport.subtitle", {
              file: lookupImportModal.fileName,
              core: lookupImportModal.coreTitle,
              target: activeCorpusTitle,
            }) }}
          </p>

          <div class="lookup-stats-row">
            <span class="lookup-stat-pill matched">
              {{ t("lookupImport.statMatched", { count: lookupImportModal.result.matched.length }) }}
            </span>
            <span
              v-if="lookupImportModal.result.ambiguous.length > 0"
              class="lookup-stat-pill ambiguous"
            >
              {{ t("lookupImport.statAmbiguous", { count: lookupImportModal.result.ambiguous.length }) }}
            </span>
            <span
              v-if="lookupImportModal.result.unmatched.length > 0"
              class="lookup-stat-pill unmatched"
            >
              {{ t("lookupImport.statUnmatched", { count: lookupImportModal.result.unmatched.length }) }}
            </span>
          </div>

          <p
            v-if="lookupImportModal.result.matched.length === 0 && lookupImportModal.result.ambiguous.length === 0"
            class="modal-text"
          >
            {{ t("lookupImport.emptyHint") }}
          </p>

          <div v-if="lookupImportModal.result.ambiguous.length > 0" class="lookup-section">
            <h4>{{ t("lookupImport.ambiguousHeading") }}</h4>
            <div class="lookup-ambiguous-list">
              <div
                v-for="item in lookupImportModal.result.ambiguous"
                :key="item.row.rowIndex"
                class="lookup-ambiguous-row"
              >
                <span class="lookup-ambiguous-lemma">
                  <strong>{{ item.row.lemma }}</strong>
                  <small> ({{ item.row.volume }} · L{{ item.row.lesson }})</small>
                </span>
                <select v-model="item.selectedEntryId" class="form-input lookup-ambiguous-select">
                  <option
                    v-for="cand in item.candidates"
                    :key="cand.id"
                    :value="cand.id"
                  >
                    {{ cand.lemma_native }} ({{ cand.pos || "–" }}{{ cand.gender && cand.gender !== "-" ? ` ${cand.gender}.` : "" }}) — {{ getLocalizedDefinitions(cand.definitions, locale).map((d) => d.meaning).join("; ") }}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div v-if="lookupImportModal.result.unmatched.length > 0" class="lookup-section">
            <h4>{{ t("lookupImport.unmatchedHeading") }}</h4>
            <div class="lookup-unmatched-box">
              <span
                v-for="miss in lookupImportModal.result.unmatched"
                :key="miss.row.rowIndex"
                class="lookup-unmatched-chip"
              >
                {{ miss.row.lemma }} ({{ miss.row.volume }}·L{{ miss.row.lesson }})
              </span>
            </div>
            <div class="modal-btn-row">
              <button type="button" class="btn-outline" @click="downloadUnmatchedLookupTsv">
                {{ t("lookupImport.downloadUnmatchedBtn", { count: lookupImportModal.result.unmatched.length }) }}
              </button>
            </div>
          </div>

          <div class="modal-btn-row">
            <button
              type="button"
              class="btn-primary"
              :disabled="applyingLookupImport || (lookupImportModal.result.matched.length === 0 && lookupImportModal.result.ambiguous.length === 0)"
              @click="confirmLookupImport"
            >
              {{
                applyingLookupImport
                  ? t("lookupImport.applying")
                  : t("lookupImport.confirmBtn", {
                      count: lookupImportModal.result.matched.length + lookupImportModal.result.ambiguous.length,
                    })
              }}
            </button>
            <button type="button" class="btn-outline" @click="closeLookupImportModal">
              {{ t("common.cancel") }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import pkg from "../package.json";
import BackupMeccano from "./components/BackupMeccano.vue";
import VocabularyExplorer from "./components/VocabularyExplorer.vue";
import {
  type LanguageInputMode,
  getLanguageLabel,
  getLanguageProfile,
  listLanguageProfiles,
} from "./config/languages";
import {
  getLocalizedDefinitions,
  localizeCorpusAttribution,
  localizeCorpusDescription,
  localizeCorpusLicense,
  localizeCorpusTitle,
  localizeLessonTitle,
  localizeVolumeLevel,
  localizeVolumeTitle,
  useI18n,
} from "./i18n";
import { iastToSlp1 } from "./providers/monierWilliams";
import { getDictionaryProvider } from "./providers/registry";
import {
  type LookupResolutionResult,
  formatUnmatchedAsTsvTemplate,
  matchLookupRowsAgainstCore,
  parseLookupTsv,
} from "./services/corpusLookup";
import {
  type DictionaryLinkTemplate,
  type DictionaryQueryTokens,
  adaptDictionaryUrlForRuntime,
  dictionaryLinksVersion,
  getDictionaryLinkTemplates,
  getExampleTokensForLang,
  getPlaceholdersForLang,
  hasCustomDictionaryLinks,
  isValidDictionaryUrlTemplate,
  renderDictionaryUrl,
  resetDictionaryLinkTemplates,
  saveDictionaryLinkTemplates,
} from "./services/dictionaryLinks";
import {
  betaCodeToGreek,
  containsGreek,
  greekToBetaCode,
  greekToLatinTranslit,
  stripGreekDiacritics,
} from "./services/greekTransliteration";
import {
  type HindiNounDeclension,
  type HindiVerbParadigm,
  getHindiNounDeclension,
  getHindiVerbParadigm,
} from "./services/hindiMorphology";
import { applyPwaUpdate, pwaUpdateAvailable } from "./services/pwaUpdate";
import {
  SANSKRIT_AUDIO_TOTAL,
  type SanskritAudioCacheStatus,
  cacheAllSanskritAudio,
  clearSanskritAudioCache,
  getSanskritAudioCacheStatus,
  speechService,
} from "./services/speech";
import {
  type CopyEntryRequest,
  type LastBackupMeta,
  downloadBlob,
  downloadTSV,
  getCanonicalCorpusIdForLang,
  isCanonicalCorpus,
  isTauriEnvironment,
  loadCanonicalBundle,
  storage,
} from "./services/storage";
import {
  containsDevanagari,
  devanagariHindiToIastSync,
  devanagariToIastSync,
  hkToIast,
  iastToDevanagariSync,
  iastToHk,
  isHarvardKyotoInput,
  normalizeHindiDevanagariFromRoman,
} from "./services/transliteration";
import {
  type AppUpdateInfo,
  GITHUB_RELEASES_URL,
  checkForUpdates,
  formatReleaseVersion,
  installAppUpdate,
  relaunchDesktopApp,
} from "./services/updater";
import type {
  CorpusMeta,
  DeckStats,
  DictionaryResult,
  LessonData,
  StudyCardItem,
  VolumeData,
} from "./types";

// Theme, i18n & Environment
const { locale, t, toggleLocale } = useI18n();
const logoSrc = `${import.meta.env.BASE_URL}icons/icon-192.png`;
const isTauri = ref(isTauriEnvironment());
const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");
const forceReadOnly =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("readonly") === "1";
const isReviewMode =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("review") === "1";
const isStandalonePwa = ref(
  typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true),
);
const canImportCorpora = computed(
  () =>
    !forceReadOnly &&
    !isReviewMode &&
    (isTauri.value || isStandalonePwa.value || isLocalHost),
);
const canEditCorpora = computed(
  () =>
    !forceReadOnly &&
    (isReviewMode || isTauri.value || isStandalonePwa.value || isLocalHost),
);
const runtimeModeInfo = computed(() => {
  if (isTauri.value) {
    return {
      badge: t("runtime.tauri.badge"),
      title: t("runtime.tauri.title"),
      detail: t("runtime.tauri.detail"),
    };
  }
  if (isReviewMode && !forceReadOnly) {
    return {
      badge: t("runtime.review.badge"),
      title: t("runtime.review.title"),
      detail: t("runtime.review.detail"),
    };
  }
  if (isLocalHost && !forceReadOnly) {
    if (import.meta.env.DEV) {
      return {
        badge: t("runtime.dev.badge"),
        title: t("runtime.dev.title"),
        detail: t("runtime.dev.detail"),
      };
    }
    return {
      badge: t("runtime.preview.badge"),
      title: t("runtime.preview.title"),
      detail: t("runtime.preview.detail"),
    };
  }
  if (isStandalonePwa.value && !forceReadOnly) {
    return {
      badge: t("runtime.pwa.badge"),
      title: t("runtime.pwa.title"),
      detail: t("runtime.pwa.detail"),
    };
  }
  return {
    badge: t("runtime.readonly.badge"),
    title: t("runtime.readonly.title"),
    detail: t("runtime.readonly.detail"),
  };
});
const currentTheme = ref<"light" | "dark">("light");
const isEmbedded = ref(false);
const lastBackupMeta = ref<LastBackupMeta | null>(storage.getLastBackupMeta());
const backupStatusNotice = ref("");
const backupStatusError = ref("");
let backupStatusTimer: ReturnType<typeof setTimeout> | null = null;

const lastBackupSummary = computed(() => {
  const meta = lastBackupMeta.value;
  if (!meta) return null;
  const dateObj = new Date(meta.timestamp);
  const dateFmt = locale.value === "en" ? "en-GB" : "de-DE";
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? meta.timestamp
    : dateObj.toLocaleString(dateFmt, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
  const daysAgo = Number.isNaN(dateObj.getTime())
    ? 0
    : Math.max(0, Math.floor((Date.now() - dateObj.getTime()) / 86_400_000));
  const parts = [t("backup.studyCount", { count: meta.studyEntriesCount })];
  if (meta.overridesCount > 0) {
    parts.push(t("backup.overridesCount", { count: meta.overridesCount }));
  }
  if (meta.customEntriesCount > 0) {
    parts.push(
      t("backup.customEntriesCount", { count: meta.customEntriesCount }),
    );
  }
  return {
    dateLabel,
    filename: meta.filename,
    countsLabel: parts.join(", "),
    daysAgo,
    isStale: daysAgo >= 14,
  };
});

// Navigation Tabs
type Tab = "trainer" | "explorer" | "corpora" | "dictionary" | "stats";
const currentTab = ref<Tab>("trainer");

// Corpora & Gliederung State
const languageProfiles = computed(() => listLanguageProfiles(locale.value));
const corporaList = ref<CorpusMeta[]>([]);
const selectedLangFilter = ref<string>("all");
const selectedCorpusId = ref<string>("hi-core");
const volumesList = ref<VolumeData[]>([]);
const selectedVolumeIds = ref<string[]>(["hi_core_v1"]);
const lessonsList = ref<LessonData[]>([]);
const selectedLessonIds = ref<string[]>([]);
const dueOnly = ref(true);

const corporaLanguages = computed(() => {
  const counts = new Map<string, number>();
  for (const corp of corporaList.value) {
    const code = corp.lang_code.toLowerCase().trim();
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([code, count]) => ({
    code,
    label: getLanguageLabel(code, locale.value),
    count,
  }));
});

const filteredCorporaList = computed(() => {
  if (selectedLangFilter.value === "all") return corporaList.value;
  return corporaList.value.filter(
    (c) => c.lang_code.toLowerCase().trim() === selectedLangFilter.value,
  );
});

const showCreateCorpusModal = ref(false);
const corporaError = ref("");

interface LookupImportModalState {
  fileName: string;
  coreTitle: string;
  langCode: string;
  result: LookupResolutionResult;
}
const lookupImportModal = ref<LookupImportModalState | null>(null);
const applyingLookupImport = ref(false);
const newCorpusLangCode = ref("grc");
const newCorpusTitle = ref("");
const newCorpusVolumeTitle = ref("Band 1");
const newCorpusDescription = ref("");
const createCorpusError = ref("");
const creatingCorpus = ref(false);

const filteredLessons = computed(() => {
  let list = lessonsList.value.filter((l) => (l.entry_count ?? 0) > 0);
  if (selectedVolumeIds.value.length > 0) {
    list = list.filter((l) => selectedVolumeIds.value.includes(l.volume_id));
  }
  return list;
});

const groupedFilteredLessons = computed(() => {
  const byVolume = new Map<string, LessonData[]>();
  for (const les of filteredLessons.value) {
    const arr = byVolume.get(les.volume_id) ?? [];
    arr.push(les);
    byVolume.set(les.volume_id, arr);
  }
  const groups: Array<{
    volumeId: string;
    title: string;
    level: string;
    lessons: LessonData[];
  }> = [];
  for (const vol of volumesList.value) {
    const lessons = byVolume.get(vol.id);
    if (lessons && lessons.length > 0) {
      groups.push({
        volumeId: vol.id,
        title: localizeVolumeTitle(vol, locale.value),
        level: localizeVolumeLevel(vol.level, locale.value),
        lessons,
      });
      byVolume.delete(vol.id);
    }
  }
  for (const [volumeId, lessons] of byVolume.entries()) {
    if (lessons.length > 0) {
      groups.push({
        volumeId,
        title: volumeId,
        level: "",
        lessons,
      });
    }
  }
  return groups;
});

// Study Session Queue State
const queue = ref<StudyCardItem[]>([]);
const currentIndex = ref<number>(0);
const isFlipped = ref<boolean>(false);
const showTranslit = ref<boolean>(true);

// Study Direction: target-to-de (Hindi -> DE) or de-to-target (DE -> Hindi)
type StudyDirection = "target-to-de" | "de-to-target";
const savedDirection =
  typeof localStorage !== "undefined"
    ? (localStorage.getItem("alexis_study_direction") as StudyDirection | null)
    : null;
const studyDirection = ref<StudyDirection>(
  savedDirection === "de-to-target" ? "de-to-target" : "target-to-de",
);

const targetLangLabel = computed(() => {
  const corp = corporaList.value.find((c) => c.id === selectedCorpusId.value);
  if (!corp) return getLanguageLabel("hi", locale.value);
  return getLanguageLabel(corp.lang_code, locale.value);
});

const directionLabel = computed(() => {
  if (studyDirection.value === "target-to-de") {
    return t("trainer.directionTargetToUi", { lang: targetLangLabel.value });
  }
  return t("trainer.directionUiToTarget", { lang: targetLangLabel.value });
});

function toggleDirection() {
  studyDirection.value =
    studyDirection.value === "target-to-de" ? "de-to-target" : "target-to-de";
  isFlipped.value = false;
  try {
    localStorage.setItem("alexis_study_direction", studyDirection.value);
  } catch {}
}

// Study Ordering: Alphabetical / Sequential vs. Random (Shuffle, default active)
const isShuffle = ref(
  typeof localStorage !== "undefined"
    ? localStorage.getItem("alexis_shuffle") !== "false"
    : true,
);

function toggleShuffle() {
  isShuffle.value = !isShuffle.value;
  try {
    localStorage.setItem("alexis_shuffle", isShuffle.value ? "true" : "false");
  } catch {}
  reloadQueue(dueOnly.value);
}

// Dictionary State
const dictLang = ref<string>("hi");
const dictQuery = ref("");
const dictInputRef = ref<HTMLInputElement | null>(null);
const dictLoading = ref(false);
const dictResults = ref<DictionaryResult[]>([]);
const dictLinksEditorOpen = ref(false);
const dictLinkDrafts = ref<DictionaryLinkTemplate[]>([]);
const dictLinksError = ref("");
const dictLinksNotice = ref("");

const activeDictProfile = computed(() =>
  getLanguageProfile(dictLang.value, locale.value),
);

const enabledDictLinksCount = computed(() => {
  void dictionaryLinksVersion.value;
  return getDictionaryLinkTemplates(dictLang.value, locale.value).filter(
    (item) => item.enabled,
  ).length;
});

const isDictLangCustomized = computed(() => {
  void dictionaryLinksVersion.value;
  return hasCustomDictionaryLinks(dictLang.value);
});

const activeDictPlaceholders = computed(() =>
  getPlaceholdersForLang(dictLang.value),
);

// Stats & Leitner Box Preview State
const deckStats = ref<DeckStats | null>(null);
const LEITNER_GOOD_DAYS = [1, 3, 7, 14, 30] as const;
const LEITNER_EASY_DAYS = [2, 5, 10, 21, 45] as const;
const hoveredRating = ref<1 | 2 | 3 | 4 | null>(null);

function formatDaysLabel(days: number): string {
  return days === 1
    ? t("trainer.daySingular")
    : t("trainer.dayPlural", { days });
}

// Computed Helpers
const activeCorpus = computed(() => {
  return corporaList.value.find((c) => c.id === selectedCorpusId.value);
});

const activeLanguageProfile = computed(() => {
  return getLanguageProfile(activeCorpus.value?.lang_code, locale.value);
});

const activeCorpusTitle = computed(() => {
  return activeCorpus.value
    ? localizeCorpusTitle(activeCorpus.value, locale.value)
    : selectedCorpusId.value;
});

const activeCorpusLicense = computed(() => {
  return activeCorpus.value
    ? localizeCorpusLicense(activeCorpus.value, locale.value)
    : "";
});

const activeCorpusAttribution = computed(() => {
  return activeCorpus.value
    ? localizeCorpusAttribution(activeCorpus.value, locale.value)
    : "";
});

function isSafeHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const currentCard = computed(() => {
  if (queue.value.length === 0 || currentIndex.value >= queue.value.length) {
    return null;
  }
  return queue.value[currentIndex.value];
});

const currentCardLocalizedDefs = computed(() => {
  return getLocalizedDefinitions(currentCard.value?.definitions, locale.value);
});

watch(
  () => [currentCard.value?.entry_id, isFlipped.value],
  () => {
    hoveredRating.value = null;
  },
);

const ratingOptions = computed(() => {
  const curBox = Math.min(5, Math.max(1, currentCard.value?.box_number ?? 1));
  const goodBox = Math.min(5, curBox + 1);
  const easyBox = Math.min(5, curBox + 1);
  const items: Array<{
    rating: 1 | 2 | 3 | 4;
    label: string;
    btnClass: string;
    tone: "again" | "hard" | "good" | "easy";
    targetBox: number;
    interval: number;
  }> = [
    {
      rating: 1,
      label: t("trainer.rateAgain"),
      btnClass: "btn-again",
      tone: "again",
      targetBox: 1,
      interval: 1,
    },
    {
      rating: 2,
      label: t("trainer.rateHard"),
      btnClass: "btn-hard",
      tone: "hard",
      targetBox: curBox,
      interval: 1,
    },
    {
      rating: 3,
      label: t("trainer.rateGood"),
      btnClass: "btn-good",
      tone: "good",
      targetBox: goodBox,
      interval: LEITNER_GOOD_DAYS[goodBox - 1],
    },
    {
      rating: 4,
      label: t("trainer.rateEasy"),
      btnClass: "btn-easy",
      tone: "easy",
      targetBox: easyBox,
      interval: LEITNER_EASY_DAYS[easyBox - 1],
    },
  ];
  return items.map((item) => ({
    ...item,
    subLabel:
      item.targetBox === curBox
        ? t("trainer.rateStaySub", {
            box: item.targetBox,
            days: formatDaysLabel(item.interval),
          })
        : t("trainer.rateMoveSub", {
            box: item.targetBox,
            days: formatDaysLabel(item.interval),
          }),
  }));
});

const activeRatingPreview = computed(() => {
  if (hoveredRating.value === null) return null;
  return (
    ratingOptions.value.find((opt) => opt.rating === hoveredRating.value) ??
    null
  );
});

const leitnerSlots = computed(() => {
  const curBox = Math.min(5, Math.max(1, currentCard.value?.box_number ?? 1));
  const preview = activeRatingPreview.value;
  return [1, 2, 3, 4, 5].map((box) => {
    const isTarget = preview?.targetBox === box;
    return {
      box,
      isCurrent: box === curBox,
      isTarget,
      targetTone: isTarget && preview ? preview.tone : null,
      intervalLabel:
        isTarget && preview
          ? formatDaysLabel(preview.interval)
          : formatDaysLabel(LEITNER_GOOD_DAYS[box - 1]),
    };
  });
});

const statsBoxCards = computed(() => {
  const s = deckStats.value;
  if (!s) return [];
  return [
    {
      title: "Box 1",
      count: s.box_1,
      stage: t("stats.box1Stage"),
      interval: formatDaysLabel(1),
    },
    {
      title: "Box 2",
      count: s.box_2,
      stage: t("stats.box2Stage"),
      interval: formatDaysLabel(3),
    },
    {
      title: "Box 3",
      count: s.box_3,
      stage: t("stats.box3Stage"),
      interval: formatDaysLabel(7),
    },
    {
      title: "Box 4",
      count: s.box_4,
      stage: t("stats.box4Stage"),
      interval: formatDaysLabel(14),
    },
    {
      title: "Box 5",
      count: s.box_5,
      stage: t("stats.box5Stage"),
      interval: formatDaysLabel(30),
    },
  ];
});

const isHindi = computed<boolean>(() => {
  return activeLanguageProfile.value.code === "hi";
});

const showGrammarDrawer = ref(
  localStorage.getItem("alexis_show_grammar_drawer") !== "false",
);

function toggleGrammarDrawer() {
  showGrammarDrawer.value = !showGrammarDrawer.value;
  localStorage.setItem(
    "alexis_show_grammar_drawer",
    String(showGrammarDrawer.value),
  );
}

const hindiNounDeclension = computed<HindiNounDeclension | null>(() => {
  if (!isHindi.value || !currentCard.value) return null;
  const p = (currentCard.value.pos || "").toLowerCase();
  const isN =
    p === "noun" ||
    p === "subst" ||
    p === "n" ||
    (currentCard.value.gender &&
      !currentCard.value.lemma_native.endsWith("ना"));

  if (!isN) return null;

  return getHindiNounDeclension(
    currentCard.value.lemma_native,
    currentCard.value.lemma_translit,
    currentCard.value.gender,
    locale.value,
  );
});

const hindiVerbParadigm = computed<HindiVerbParadigm | null>(() => {
  if (!isHindi.value || !currentCard.value) return null;
  const p = (currentCard.value.pos || "").toLowerCase();
  const isV =
    p === "verb" ||
    p === "v" ||
    (currentCard.value.lemma_native.endsWith("ना") &&
      (currentCard.value.tags?.some((t) => t.includes("verb")) ||
        (!currentCard.value.gender && p !== "noun" && p !== "adj")));

  if (!isV) return null;

  return getHindiVerbParadigm(
    currentCard.value.lemma_native,
    currentCard.value.lemma_translit,
    locale.value,
  );
});

const currentCardCorpusNotes = computed(() => {
  const defs = currentCardLocalizedDefs.value;
  const parts: string[] = [];
  for (const d of defs) {
    const clean = d.notes?.trim();
    if (clean && !parts.includes(clean)) {
      parts.push(clean);
    }
  }
  return parts.join(" · ");
});

const editingCardNote = ref(false);
const cardNoteDraft = ref("");
const cardNoteInputRef = ref<HTMLTextAreaElement | null>(null);

watch(
  () => [currentCard.value?.entry_id, isFlipped.value],
  ([, flipped]) => {
    if (!flipped) {
      editingCardNote.value = false;
    }
  },
);

function openCardNoteEditor() {
  if (!currentCard.value) return;
  cardNoteDraft.value = currentCard.value.user_note || "";
  editingCardNote.value = true;
  nextTick(() => cardNoteInputRef.value?.focus());
}

async function saveCardNote() {
  if (!currentCard.value) return;
  const saved = await storage.saveUserNote(
    currentCard.value.entry_id,
    cardNoteDraft.value,
  );
  currentCard.value.user_note = saved;
  editingCardNote.value = false;
}

function onCardNoteKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") {
    e.preventDefault();
    editingCardNote.value = false;
  } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    void saveCardNote();
  }
}

const selectedVolumesSummary = computed(() => {
  if (selectedLessonIds.value.length > 0) {
    const selectedLessons = lessonsList.value.filter((l) =>
      selectedLessonIds.value.includes(l.id),
    );
    if (selectedLessons.length === 1) {
      return localizeLessonTitle(selectedLessons[0].title, locale.value);
    }
    if (selectedLessons.length <= 3) {
      return selectedLessons
        .map((l) => {
          const localized = localizeLessonTitle(l.title, locale.value);
          const m = localized.match(/^((?:Lektion|Lesson)\s+\d+)/i);
          return m ? m[1] : localized;
        })
        .join(", ");
    }
    return t("common.lessonsCount", { count: selectedLessons.length });
  }
  if (selectedVolumeIds.value.length === 0) return t("common.noUnit");
  if (
    selectedVolumeIds.value.length === volumesList.value.length &&
    volumesList.value.length > 0
  ) {
    return t("common.allVolumesCount", { count: volumesList.value.length });
  }
  const titles = volumesList.value
    .filter((v) => selectedVolumeIds.value.includes(v.id))
    .map((v) => localizeVolumeTitle(v, locale.value));
  return titles.join(" + ");
});

// Linguistic format helpers
function formatGender(gender?: string | null): string {
  if (!gender || gender === "-") return t("gender.unknown");
  const g = gender.toLowerCase().trim();
  if (g === "m") return t("gender.m");
  if (g === "f") return t("gender.f");
  if (g === "n") return t("gender.n");
  if (g === "m/f") return t("gender.mf");
  return `${gender}.`;
}

function formatGenderShort(gender?: string | null): string {
  if (!gender || gender === "-") return "";
  const g = gender.toLowerCase().trim();
  if (g === "m") return "m.";
  if (g === "f") return "f.";
  if (g === "n") return "n.";
  if (g === "m/f") return "m./f.";
  return `${gender}.`;
}

function formatPos(pos?: string | null): string {
  if (!pos) return "";
  const p = pos.toLowerCase().trim();
  switch (p) {
    case "noun":
    case "subst":
      return t("pos.noun");
    case "verb":
      return t("pos.verb");
    case "adj":
      return t("pos.adj");
    case "adv":
      return t("pos.adv");
    case "pron":
      return t("pos.pron");
    case "num":
      return t("pos.num");
    case "interj":
      return t("pos.interj");
    case "konj":
    case "conj":
      return t("pos.conj");
    case "ptk":
    case "part":
      return t("pos.part");
    case "prep":
      return t("pos.prep");
    case "postp":
      return t("pos.postp");
    case "ind":
      return t("pos.ind");
    default:
      return pos;
  }
}

// Speech Synthesis & Offline Audio helper
function speakCurrentCard() {
  if (!currentCard.value) return;
  const lang = activeLanguageProfile.value.code;
  speechService.speak(currentCard.value.lemma_native, lang, {
    entryId: currentCard.value.entry_id,
  });
}

// Theme Toggle
function toggleTheme() {
  currentTheme.value = currentTheme.value === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", currentTheme.value);
}

// Keyboard Shortcut Handler for Spaced Repetition Study
function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  const tag = target?.tagName?.toLowerCase();
  if (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target?.isContentEditable
  ) {
    return;
  }

  if (currentTab.value !== "trainer" || !currentCard.value) return;

  if (e.code === "Space" || e.key === " ") {
    e.preventDefault();
    if (!isFlipped.value) {
      isFlipped.value = true;
    } else {
      submitRating(3); // Space on revealed card votes "Gut"
    }
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (!isFlipped.value) {
      isFlipped.value = true;
    }
  } else if (isFlipped.value) {
    if (e.key === "1") {
      e.preventDefault();
      submitRating(1);
    } else if (e.key === "2") {
      e.preventDefault();
      submitRating(2);
    } else if (e.key === "3") {
      e.preventDefault();
      submitRating(3);
    } else if (e.key === "4") {
      e.preventDefault();
      submitRating(4);
    }
  }

  if (e.key === "u" || e.key === "U" || e.key === "t" || e.key === "T") {
    showTranslit.value = !showTranslit.value;
  } else if (e.key === "v" || e.key === "V") {
    e.preventDefault();
    speakCurrentCard();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    toggleDirection();
  } else if (e.key === "s" || e.key === "S") {
    e.preventDefault();
    toggleShuffle();
  } else if (e.key === "g" || e.key === "G") {
    if (
      isFlipped.value &&
      isHindi.value &&
      (hindiNounDeclension.value || hindiVerbParadigm.value)
    ) {
      e.preventDefault();
      toggleGrammarDrawer();
    }
  } else if ((e.key === "n" || e.key === "N") && isFlipped.value) {
    e.preventDefault();
    openCardNoteEditor();
  }
}

// Modal States
const showHelpModal = ref(false);

// Help Modal Section State
const activeHelpSection = ref<string>("sec-1");
const helpSections = computed(() => [
  { id: "sec-1", title: t("help.sec1"), num: "1" },
  { id: "sec-2", title: t("help.sec2"), num: "2" },
  { id: "sec-3", title: t("help.sec3"), num: "3" },
  { id: "sec-4", title: t("help.sec4"), num: "4" },
  { id: "sec-5", title: t("help.sec5"), num: "5" },
  { id: "sec-6", title: t("help.sec6"), num: "6" },
  { id: "sec-7", title: t("help.sec7"), num: "7" },
  { id: "sec-8", title: t("help.sec8"), num: "8" },
  { id: "sec-9", title: t("help.sec9"), num: "9" },
]);

const appVersion = pkg.version;
const releaseNotesRaw = ref("");

watch(showHelpModal, async (open) => {
  if (open && !releaseNotesRaw.value) {
    try {
      const mod = await import("../docs/release-notes.md?raw");
      releaseNotesRaw.value = mod.default;
    } catch (err) {
      console.warn("Could not load release notes:", err);
    }
  }
});

const releaseNotesEntries = computed(() => {
  if (!releaseNotesRaw.value) return [];
  const blocks = releaseNotesRaw.value
    .split(/\n---\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const parsed: Array<{ heading: string; lines: string[] }> = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    const headingLine = lines.find((l) => l.startsWith("## "));
    if (!headingLine) continue;
    const heading = headingLine.replace(/^##\s+/, "").trim();
    const bullets = lines
      .filter((l) => l.trim().startsWith("- "))
      .map((l) => l.trim().slice(2).replace(/\*\*/g, "").replace(/`/g, ""));
    parsed.push({ heading, lines: bullets });
  }
  return parsed;
});

function selectHelpSection(id: string) {
  activeHelpSection.value = id;
}
const showInstallModal = ref(false);
const deferredInstallPrompt = ref<any>(null);
const audioCacheStatus = ref<SanskritAudioCacheStatus>({
  cached: 0,
  total: SANSKRIT_AUDIO_TOTAL,
  supported: false,
});
const audioCaching = ref(false);
const audioCacheNotice = ref("");
let audioCacheAbort: AbortController | null = null;

async function refreshAudioCacheStatus() {
  audioCacheStatus.value = await getSanskritAudioCacheStatus();
}

watch(showInstallModal, (open) => {
  if (open && !isTauri.value) {
    void refreshAudioCacheStatus();
  }
});

async function downloadAllSanskritAudio() {
  if (audioCaching.value) return;
  audioCaching.value = true;
  audioCacheNotice.value = "";
  audioCacheAbort = new AbortController();
  try {
    const res = await cacheAllSanskritAudio((done, total) => {
      audioCacheStatus.value = {
        cached: done,
        total,
        supported: true,
      };
    }, audioCacheAbort.signal);
    if (audioCacheAbort.signal.aborted) {
      audioCacheNotice.value = t("offline.audioPaused", {
        cached: res.cached,
        total: res.total,
      });
    } else if (res.failed > 0) {
      audioCacheNotice.value = t("offline.audioPartial", {
        cached: res.cached,
        total: res.total,
        failed: res.failed,
      });
    } else {
      audioCacheNotice.value = t("offline.audioAllDone", {
        cached: res.cached,
      });
    }
  } catch (err: unknown) {
    audioCacheNotice.value = t("offline.audioFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
  } finally {
    audioCaching.value = false;
    audioCacheAbort = null;
    await refreshAudioCacheStatus();
  }
}

function cancelSanskritAudioDownload() {
  audioCacheAbort?.abort();
}

async function removeSanskritAudioCache() {
  if (audioCaching.value) return;
  try {
    await clearSanskritAudioCache();
    audioCacheNotice.value = t("offline.audioCleared");
  } catch (err: unknown) {
    audioCacheNotice.value = t("offline.audioClearFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
  } finally {
    await refreshAudioCacheStatus();
  }
}

function onBeforeInstallPrompt(e: Event) {
  e.preventDefault();
  deferredInstallPrompt.value = e;
}

function handleOfflineOrInstall() {
  showInstallModal.value = true;
}

async function triggerPwaInstall() {
  if (deferredInstallPrompt.value) {
    deferredInstallPrompt.value.prompt();
    const { outcome } = await deferredInstallPrompt.value.userChoice;
    if (outcome === "accepted") {
      deferredInstallPrompt.value = null;
    }
  }
}

function downloadJSON(data: unknown, filename: string) {
  downloadBlob(
    JSON.stringify(data, null, 2),
    filename,
    "application/json;charset=utf-8",
  );
}

async function downloadActiveCorpus() {
  const bundle = await storage.getCorpusBundleAsync(selectedCorpusId.value);
  if (bundle) {
    downloadJSON(bundle, `${selectedCorpusId.value}_vokabeln.json`);
  }
}

function showBackupNotice(msg: string) {
  backupStatusError.value = "";
  backupStatusNotice.value = msg;
  if (backupStatusTimer) clearTimeout(backupStatusTimer);
  backupStatusTimer = setTimeout(() => {
    backupStatusNotice.value = "";
  }, 5000);
}

async function downloadStudyBackup() {
  backupStatusError.value = "";
  const backup = await storage.exportStudyBackup();
  const filename = `alexis_lernstand_backup_${new Date().toISOString().slice(0, 10)}.json`;
  downloadJSON(backup, filename);
  const customEntriesCount = (backup.custom_corpora ?? []).reduce(
    (acc, c) => acc + c.entries.length,
    0,
  );
  const meta: LastBackupMeta = {
    timestamp: backup.created_at,
    filename,
    studyEntriesCount: Object.keys(backup.study_state).length,
    overridesCount: backup.entry_overrides?.length ?? 0,
    customEntriesCount,
  };
  storage.setLastBackupMeta(meta);
  lastBackupMeta.value = meta;
  showBackupNotice(t("backup.savedNotice", { filename }));
}

async function handleBackupRestoreUpload(e: Event) {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  backupStatusError.value = "";
  backupStatusNotice.value = "";
  try {
    const parsed = JSON.parse(await file.text());
    const inspection = await storage.inspectStudyBackup(parsed);
    const dateFmt = locale.value === "en" ? "en-GB" : "de-DE";
    const createdLabel = inspection.createdAt
      ? new Date(inspection.createdAt).toLocaleString(dateFmt, {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : t("common.unknownDate");
    const skippedSuffix =
      inspection.skippedStudyCount > 0
        ? t("backup.skippedUnknown", { count: inspection.skippedStudyCount })
        : "";
    const previewParts = [
      `${t("backup.studyCount", { count: inspection.applicableStudyCount })}${skippedSuffix}`,
    ];
    if (inspection.overridesCount > 0) {
      previewParts.push(
        t("backup.overridesCount", { count: inspection.overridesCount }),
      );
    }
    if (inspection.customEntriesCount > 0) {
      previewParts.push(
        t("backup.customEntriesCount", {
          count: inspection.customEntriesCount,
        }),
      );
    }
    const confirmed = window.confirm(
      t("backup.restoreConfirm", {
        schema: inspection.schemaVersion,
        date: createdLabel,
        parts: previewParts.join(", "),
      }),
    );
    if (!confirmed) return;

    const result = await storage.importStudyBackup(parsed);
    corporaList.value = await storage.listCorpora();
    volumesList.value = await storage.listVolumes(selectedCorpusId.value);
    lessonsList.value = await storage.listLessons(selectedCorpusId.value);
    await reloadQueue(dueOnly.value);
    await refreshStats();
    const parts = [
      t("backup.studyCount", { count: result.restoredStudyCount }),
    ];
    if (result.restoredOverridesCount > 0) {
      parts.push(
        t("backup.overridesCount", { count: result.restoredOverridesCount }),
      );
    }
    if (result.restoredCustomEntriesCount > 0) {
      parts.push(
        t("backup.customEntriesCount", {
          count: result.restoredCustomEntriesCount,
        }),
      );
    }
    showBackupNotice(t("backup.restoredNotice", { parts: parts.join(", ") }));
  } catch (err) {
    backupStatusError.value =
      err instanceof Error ? err.message : t("backup.readError");
  } finally {
    target.value = "";
  }
}

async function exportSingleLessonTSV(les: LessonData) {
  const content = await storage.exportSelectionTSV(
    selectedCorpusId.value,
    [les.volume_id],
    [les.id],
  );
  const safeTitle = les.title.toLowerCase().replace(/\s+/g, "_");
  const filename = `${selectedCorpusId.value}_${les.volume_id}_${safeTitle}.tsv`;
  downloadTSV(content, filename);
}

async function exportSelectedLessonsTSV() {
  const vIds =
    selectedVolumeIds.value.length > 0 ? selectedVolumeIds.value : undefined;
  const lIds =
    selectedLessonIds.value.length > 0 ? selectedLessonIds.value : undefined;
  const content = await storage.exportSelectionTSV(
    selectedCorpusId.value,
    vIds,
    lIds,
  );
  const countDesc =
    selectedLessonIds.value.length > 0
      ? `${selectedLessonIds.value.length}lektionen`
      : "auswahl";
  const filename = `${selectedCorpusId.value}_${countDesc}_${new Date().toISOString().slice(0, 10)}.tsv`;
  downloadTSV(content, filename);
}

// Lifecycle Init
let standaloneMediaQuery: MediaQueryList | null = null;
function onStandaloneMediaChange(e: MediaQueryListEvent) {
  isStandalonePwa.value = e.matches;
}

onMounted(async () => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  standaloneMediaQuery =
    window.matchMedia?.("(display-mode: standalone)") ?? null;
  standaloneMediaQuery?.addEventListener?.("change", onStandaloneMediaChange);

  // Check embed parameter from URL
  const params = new URLSearchParams(window.location.search);
  if (params.get("embed") === "true" || window.self !== window.top) {
    isEmbedded.value = true;
  }
  if (isReviewMode && !params.get("tab")) {
    currentTab.value = "explorer";
  }

  // Load available corpora
  corporaList.value = await storage.listCorpora();
  if (corporaList.value.length > 0) {
    const requested = params.get("corpus");
    const initialCorpus =
      requested && corporaList.value.some((c) => c.id === requested)
        ? requested
        : corporaList.value.some((c) => c.id === "hi-core")
          ? "hi-core"
          : corporaList.value[0].id;
    await selectCorpus(initialCorpus, false);
    dictLang.value = activeLanguageProfile.value.code;
  }

  // Handle lesson/volume params
  const volParam = params.get("volume");
  if (volParam) {
    selectedVolumeIds.value = [volParam];
  }
  const lesParam = params.get("lesson");
  if (lesParam) {
    selectedLessonIds.value = [lesParam];
  }

  // Load queue
  await reloadQueue(dueOnly.value);
  await refreshStats();

  if (isTauri.value) {
    desktopUpdateTimer = setTimeout(() => {
      runDesktopUpdateCheck(false);
    }, 4000);

    try {
      const { listen } = await import("@tauri-apps/api/event");
      const unlisten = await listen<string>("menu-event", (event) => {
        switch (event.payload) {
          case "import_tsv":
            currentTab.value = "corpora";
            nextTick(() => tsvFileInput.value?.click());
            break;
          case "export_tsv":
            exportSelectedLessonsTSV();
            break;
          case "backup_json":
            downloadStudyBackup();
            break;
          case "tab_trainer":
            currentTab.value = "trainer";
            break;
          case "tab_explorer":
            currentTab.value = "explorer";
            break;
          case "tab_corpora":
            currentTab.value = "corpora";
            break;
          case "tab_dictionary":
            openDictionaryTab();
            break;
          case "tab_stats":
            currentTab.value = "stats";
            break;
          case "toggle_theme":
            toggleTheme();
            break;
          case "toggle_direction":
            toggleDirection();
            break;
          case "toggle_shuffle":
            toggleShuffle();
            break;
          case "open_help_manual":
            activeHelpSection.value = "sec-1";
            showHelpModal.value = true;
            break;
          case "open_help_updates":
            activeHelpSection.value = "sec-9";
            showHelpModal.value = true;
            break;
          case "check_updates":
            activeHelpSection.value = "sec-9";
            showHelpModal.value = true;
            runDesktopUpdateCheck(true);
            break;
        }
      });
      if (isUnmounted) {
        unlisten();
      } else {
        unlistenMenu = unlisten;
      }
    } catch (err) {
      console.warn("Could not attach menu listener:", err);
    }
  }
});

onUnmounted(() => {
  isUnmounted = true;
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  standaloneMediaQuery?.removeEventListener?.(
    "change",
    onStandaloneMediaChange,
  );
  standaloneMediaQuery = null;
  if (desktopUpdateTimer) {
    clearTimeout(desktopUpdateTimer);
    desktopUpdateTimer = null;
  }
  if (backupStatusTimer) {
    clearTimeout(backupStatusTimer);
    backupStatusTimer = null;
  }
  unlistenMenu?.();
  unlistenMenu = null;
  audioCacheAbort?.abort();
  audioCacheAbort = null;
});

// Desktop Auto-Updater & Native Menu Refs (Tauri)
const tsvFileInput = ref<HTMLInputElement | null>(null);
let isUnmounted = false;
let unlistenMenu: (() => void) | null = null;
const desktopUpdateInfo = shallowRef<AppUpdateInfo | null>(null);
const desktopUpdateChecking = ref(false);
const desktopUpdateInstalling = ref(false);
const desktopUpdateInstalled = ref(false);
const desktopUpdateProgress = ref<number | null>(null);
const desktopUpdateNotice = ref("");
const desktopUpdateError = ref("");
const desktopUpdateDismissed = ref(false);
let desktopUpdateTimer: ReturnType<typeof setTimeout> | null = null;

const desktopUpdateVersionLabel = computed(() =>
  formatReleaseVersion(desktopUpdateInfo.value?.version),
);

async function runDesktopUpdateCheck(manual: boolean) {
  if (!isTauri.value || desktopUpdateChecking.value) return;
  if (desktopUpdateInstalled.value) {
    desktopUpdateNotice.value = t("update.alreadyInstalled");
    return;
  }
  desktopUpdateChecking.value = true;
  desktopUpdateError.value = "";
  if (manual) {
    desktopUpdateNotice.value = "";
  }
  try {
    const info = await checkForUpdates();
    desktopUpdateInfo.value = info;
    if (info.available) {
      desktopUpdateDismissed.value = false;
      const verLabel = formatReleaseVersion(info.version);
      desktopUpdateNotice.value = verLabel
        ? t("update.versionAvailable", { version: verLabel })
        : t("update.newDesktopAvailable");
    } else if (manual) {
      if (info.error) {
        desktopUpdateError.value = info.error;
        desktopUpdateNotice.value = "";
      } else {
        desktopUpdateNotice.value = t("update.alreadyLatest");
      }
    }
  } finally {
    desktopUpdateChecking.value = false;
  }
}

async function triggerDesktopRelaunch() {
  try {
    await relaunchDesktopApp();
  } catch (err: unknown) {
    desktopUpdateError.value = t("update.relaunchFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function installDesktopUpdate() {
  const update = desktopUpdateInfo.value?.update;
  if (!update || desktopUpdateInstalling.value || desktopUpdateInstalled.value)
    return;
  desktopUpdateInstalling.value = true;
  desktopUpdateProgress.value = null;
  desktopUpdateError.value = "";
  try {
    await installAppUpdate(update, (downloaded, total) => {
      if (total && total > 0) {
        desktopUpdateProgress.value = Math.min(
          100,
          Math.round((downloaded / total) * 100),
        );
      }
    });
    desktopUpdateInstalled.value = true;
    desktopUpdateProgress.value = 100;
    desktopUpdateNotice.value = t("update.installedSoon");
    setTimeout(() => {
      triggerDesktopRelaunch();
    }, 400);
  } catch (err: unknown) {
    desktopUpdateError.value = t("update.installFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
    desktopUpdateNotice.value = "";
  } finally {
    desktopUpdateInstalling.value = false;
  }
}

// Selection & Queue Sync Logic
let corpusSelectSeq = 0;
let reloadQueueSeq = 0;
let corporaSelectionDirty = false;

watch(
  [selectedVolumeIds, selectedLessonIds, dueOnly],
  () => {
    if (currentTab.value === "corpora") {
      corporaSelectionDirty = true;
    }
  },
  { deep: true },
);

watch(currentTab, (tab) => {
  if (tab === "trainer" && corporaSelectionDirty) {
    void reloadQueue(dueOnly.value);
  }
});

async function selectCorpus(corpusId: string, syncSession = true) {
  const seq = ++corpusSelectSeq;
  selectedCorpusId.value = corpusId;
  const [volumes, lessons] = await Promise.all([
    storage.listVolumes(corpusId),
    storage.listLessons(corpusId),
  ]);
  if (seq !== corpusSelectSeq) return;
  volumesList.value = volumes;
  lessonsList.value = lessons;
  selectedLessonIds.value = [];
  // Default: select only first volume (e.g. Vol. 1)
  if (volumesList.value.length > 0) {
    selectedVolumeIds.value = [volumesList.value[0].id];
  } else {
    selectedVolumeIds.value = [];
  }
  await nextTick();
  if (seq !== corpusSelectSeq) return;
  corporaSelectionDirty = false;
  if (syncSession) {
    if (!dictQuery.value.trim()) {
      dictLang.value = activeLanguageProfile.value.code;
    }
    await Promise.all([reloadQueue(dueOnly.value), refreshStats()]);
  }
}

const importNotice = ref<string>("");

function openCreateCorpusModal() {
  if (!canImportCorpora.value) return;
  createCorpusError.value = "";
  newCorpusLangCode.value =
    selectedLangFilter.value !== "all"
      ? selectedLangFilter.value
      : activeLanguageProfile.value.code || "grc";
  newCorpusTitle.value = "";
  newCorpusVolumeTitle.value = t("createCorpus.volumePlaceholder");
  newCorpusDescription.value = "";
  showCreateCorpusModal.value = true;
}

async function submitCreateCorpus() {
  if (!canImportCorpora.value || creatingCorpus.value) return;
  createCorpusError.value = "";
  const title = newCorpusTitle.value.trim();
  if (!title) {
    createCorpusError.value = t("createCorpus.missingTitle");
    return;
  }
  creatingCorpus.value = true;
  try {
    const created = await storage.createCorpus({
      title,
      lang_code: newCorpusLangCode.value,
      description: newCorpusDescription.value.trim() || undefined,
      initial_volume_title:
        newCorpusVolumeTitle.value.trim() ||
        t("createCorpus.volumePlaceholder"),
    });
    corporaList.value = await storage.listCorpora();
    if (
      selectedLangFilter.value !== "all" &&
      selectedLangFilter.value !== created.lang_code
    ) {
      selectedLangFilter.value = created.lang_code;
    }
    showCreateCorpusModal.value = false;
    await selectCorpus(created.id, true);
    importNotice.value = t("corpora.createdNotice", {
      title: created.title,
      lang: getLanguageLabel(created.lang_code, locale.value),
    });
    setTimeout(() => {
      importNotice.value = "";
    }, 4000);
  } catch (err: unknown) {
    createCorpusError.value =
      err instanceof Error ? err.message : t("createCorpus.createFailed");
  } finally {
    creatingCorpus.value = false;
  }
}

async function handleDeleteCorpus(corp: CorpusMeta) {
  if (!canImportCorpora.value || isCanonicalCorpus(corp.id)) return;
  corporaError.value = "";
  const displayTitle = localizeCorpusTitle(corp, locale.value);
  const confirmed = window.confirm(
    t("corpora.deleteConfirm", { title: displayTitle }),
  );
  if (!confirmed) return;

  try {
    await storage.deleteCorpus(corp.id);
    corporaList.value = await storage.listCorpora();
    if (
      selectedLangFilter.value !== "all" &&
      !corporaList.value.some(
        (c) => c.lang_code.toLowerCase() === selectedLangFilter.value,
      )
    ) {
      selectedLangFilter.value = "all";
    }
    if (selectedCorpusId.value === corp.id && corporaList.value.length > 0) {
      await selectCorpus(corporaList.value[0].id, true);
    }
    importNotice.value = t("corpora.deletedNotice", { title: displayTitle });
    setTimeout(() => {
      importNotice.value = "";
    }, 4000);
  } catch (err: unknown) {
    corporaError.value = t("corpora.deleteFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function handleFileUpload(e: Event) {
  if (!canImportCorpora.value) return;
  corporaError.value = "";
  const target = e.target as HTMLInputElement;
  if (!target.files || target.files.length === 0) return;
  const file = target.files[0];
  try {
    const text = await file.text();
    const defaultVolId = volumesList.value[0]?.id || "v1";
    const parsedLookup = parseLookupTsv(text, defaultVolId);
    if (parsedLookup.isLookupMode) {
      const lang = activeLanguageProfile.value.code;
      const coreId = getCanonicalCorpusIdForLang(lang);
      const coreBundle = coreId ? await loadCanonicalBundle(coreId) : undefined;
      if (!coreBundle) {
        corporaError.value = t("corpora.lookupNoCoreError");
        return;
      }
      const result = matchLookupRowsAgainstCore(
        parsedLookup.rows,
        coreBundle.entries,
        lang,
      );
      lookupImportModal.value = {
        fileName: file.name,
        coreTitle: localizeCorpusTitle(coreBundle.corpus, locale.value),
        langCode: lang,
        result,
      };
      return;
    }

    const count = await storage.importTSV(text, selectedCorpusId.value);
    importNotice.value = t("corpora.importedNotice", {
      count,
      file: file.name,
    });
    volumesList.value = await storage.listVolumes(selectedCorpusId.value);
    lessonsList.value = await storage.listLessons(selectedCorpusId.value);
    if (selectedVolumeIds.value.length === 0) {
      selectedVolumeIds.value = volumesList.value.map((v) => v.id);
    }
    await nextTick();
    await reloadQueue(dueOnly.value);
    await refreshStats();
    setTimeout(() => {
      importNotice.value = "";
    }, 4000);
  } finally {
    target.value = "";
  }
}

function closeLookupImportModal() {
  lookupImportModal.value = null;
}

function downloadUnmatchedLookupTsv() {
  const modal = lookupImportModal.value;
  if (!modal || modal.result.unmatched.length === 0) return;
  const tsv = formatUnmatchedAsTsvTemplate(
    modal.result.unmatched,
    modal.langCode,
  );
  const baseName = modal.fileName.replace(/\.[^.]+$/, "");
  const suffix = locale.value === "en" ? "_missing" : "_fehlend";
  downloadTSV(tsv, `${baseName}${suffix}.tsv`);
}

async function confirmLookupImport() {
  const modal = lookupImportModal.value;
  if (!modal || applyingLookupImport.value) return;

  const requests: CopyEntryRequest[] = [];
  for (const m of modal.result.matched) {
    requests.push({
      sourceEntry: m.entry,
      volumeId: m.row.volume,
      lessonNumber: m.row.lesson,
      extraTags: m.row.tags,
      extraNotes: m.row.notes,
    });
  }
  for (const a of modal.result.ambiguous) {
    const chosen =
      a.candidates.find((c) => c.id === a.selectedEntryId) ?? a.candidates[0];
    if (chosen) {
      requests.push({
        sourceEntry: chosen,
        volumeId: a.row.volume,
        lessonNumber: a.row.lesson,
        extraTags: a.row.tags,
        extraNotes: a.row.notes,
      });
    }
  }
  if (requests.length === 0) return;

  applyingLookupImport.value = true;
  corporaError.value = "";
  try {
    const { added, merged } = await storage.copyEntriesToCorpus(
      selectedCorpusId.value,
      requests,
    );
    const fileName = modal.fileName;
    lookupImportModal.value = null;
    importNotice.value = t("corpora.copiedFromLookupNotice", {
      added,
      merged,
      file: fileName,
    });
    volumesList.value = await storage.listVolumes(selectedCorpusId.value);
    lessonsList.value = await storage.listLessons(selectedCorpusId.value);
    if (selectedVolumeIds.value.length === 0) {
      selectedVolumeIds.value = volumesList.value.map((v) => v.id);
    }
    await nextTick();
    await reloadQueue(dueOnly.value);
    await refreshStats();
    setTimeout(() => {
      importNotice.value = "";
    }, 4500);
  } catch (err: unknown) {
    corporaError.value = err instanceof Error ? err.message : String(err);
  } finally {
    applyingLookupImport.value = false;
  }
}

async function handleCorporaChanged() {
  corporaList.value = await storage.listCorpora();
}

function selectAllVolumes() {
  selectedVolumeIds.value = volumesList.value.map((v) => v.id);
  selectedLessonIds.value = [];
}

async function startSessionWithSelectedVolumes() {
  await reloadQueue(dueOnly.value);
  currentTab.value = "trainer";
}

function startSessionWithItems(items: StudyCardItem[]) {
  reloadQueueSeq++;
  corporaSelectionDirty = false;
  queue.value = [...items];
  currentIndex.value = 0;
  isFlipped.value = false;
  currentTab.value = "trainer";
}

async function handleEntriesUpdated() {
  volumesList.value = await storage.listVolumes(selectedCorpusId.value);
  lessonsList.value = await storage.listLessons(selectedCorpusId.value);
  await Promise.all([reloadQueue(dueOnly.value), refreshStats()]);
}

async function reloadQueue(onlyDue: boolean) {
  const seq = ++reloadQueueSeq;
  corporaSelectionDirty = false;
  currentIndex.value = 0;
  isFlipped.value = false;
  const loaded = await storage.getStudyQueue({
    corpus_id: selectedCorpusId.value,
    volume_ids:
      selectedVolumeIds.value.length > 0 ? selectedVolumeIds.value : undefined,
    lesson_ids:
      selectedLessonIds.value.length > 0 ? selectedLessonIds.value : undefined,
    due_only: onlyDue,
    shuffle: isShuffle.value,
  });
  if (seq !== reloadQueueSeq) return;
  queue.value = loaded;
}

async function submitRating(rating: number) {
  if (!currentCard.value) return;
  hoveredRating.value = null;

  await storage.recordReview({
    entry_id: currentCard.value.entry_id,
    rating,
    direction: "NATIVE_TO_MEANING",
  });

  isFlipped.value = false;
  currentIndex.value += 1;
  await refreshStats();
}

async function refreshStats() {
  deckStats.value = await storage.getDeckStats(selectedCorpusId.value);
}

// Dictionary Action
let dictSearchSeq = 0;
let dictTranslitSeq = 0;

async function toggleDictTransliteration(mode: LanguageInputMode) {
  if (!dictQuery.value.trim()) {
    dictInputRef.value?.focus();
    return;
  }

  const seq = ++dictTranslitSeq;
  const inputEl = dictInputRef.value;
  const full = dictQuery.value;
  const selStart = inputEl?.selectionStart ?? null;
  const selEnd = inputEl?.selectionEnd ?? null;
  const hasSelection =
    selStart !== null && selEnd !== null && selStart !== selEnd;

  const targetSlice = hasSelection ? full.slice(selStart, selEnd) : full;
  const convertedSlice = await mode.toggle(targetSlice);
  if (seq !== dictTranslitSeq) return;

  if (hasSelection) {
    dictQuery.value =
      full.slice(0, selStart) + convertedSlice + full.slice(selEnd);
    const nextEnd = selStart + convertedSlice.length;
    await nextTick();
    if (dictInputRef.value) {
      dictInputRef.value.focus();
      dictInputRef.value.setSelectionRange(selStart, nextEnd);
    }
  } else {
    dictQuery.value = convertedSlice;
    await nextTick();
    if (dictInputRef.value) {
      dictInputRef.value.focus();
      const endPos = convertedSlice.length;
      dictInputRef.value.setSelectionRange(endPos, endPos);
    }
  }
}

function onDictInputKeydown(e: KeyboardEvent) {
  if (e.altKey && (e.metaKey || e.ctrlKey)) {
    const mode = activeDictProfile.value.inputModes.find(
      (m) => m.shortcutCode === e.code,
    );
    if (mode) {
      e.preventDefault();
      void toggleDictTransliteration(mode);
    }
  }
}

function openDictionaryTab() {
  if (dictResults.value.length === 0 && !dictQuery.value.trim()) {
    dictLang.value = activeLanguageProfile.value.code;
  }
  currentTab.value = "dictionary";
}

function loadDictLinkDrafts() {
  dictLinkDrafts.value = getDictionaryLinkTemplates(
    dictLang.value,
    locale.value,
  ).map((item) => ({ ...item }));
  dictLinksError.value = "";
}

function toggleDictLinksEditor() {
  if (dictLinksEditorOpen.value) {
    dictLinksEditorOpen.value = false;
    return;
  }
  dictLinksNotice.value = "";
  loadDictLinkDrafts();
  dictLinksEditorOpen.value = true;
}

function closeDictLinksEditor() {
  dictLinksEditorOpen.value = false;
  dictLinksError.value = "";
}

function addDraftDictLink() {
  const newId = `${dictLang.value}-custom-${Date.now().toString(36)}-${dictLinkDrafts.value.length + 1}`;
  dictLinkDrafts.value.push({
    id: newId,
    label: "",
    urlTemplate: "",
    enabled: true,
    isDefault: false,
  });
  dictLinksError.value = "";
  dictLinksNotice.value = "";
}

function removeDraftDictLink(idx: number) {
  dictLinkDrafts.value.splice(idx, 1);
  dictLinksError.value = "";
  dictLinksNotice.value = "";
}

function buildDictTestTokens(langCode: string): Partial<DictionaryQueryTokens> {
  const raw = dictQuery.value.trim();
  if (!raw) {
    return getExampleTokensForLang(langCode);
  }
  if (langCode === "grc") {
    const native = containsGreek(raw)
      ? raw.normalize("NFC")
      : betaCodeToGreek(raw);
    return {
      query: raw,
      native,
      translit: greekToLatinTranslit(native),
      stripped: stripGreekDiacritics(native),
      beta: greekToBetaCode(native),
    };
  }
  if (langCode === "hi") {
    const isDeva = containsDevanagari(raw);
    const iast = isDeva
      ? devanagariHindiToIastSync(raw)
      : isHarvardKyotoInput(raw, true)
        ? hkToIast(raw)
        : raw.toLowerCase();
    const native = isDeva
      ? raw
      : normalizeHindiDevanagariFromRoman(iastToDevanagariSync(iast));
    return {
      query: raw,
      native,
      translit: iast,
      stripped: native,
      hk: iastToHk(iast),
    };
  }
  const isDeva = containsDevanagari(raw);
  const iast = isDeva
    ? devanagariToIastSync(raw)
    : isHarvardKyotoInput(raw, true)
      ? hkToIast(raw)
      : raw.toLowerCase();
  const native = isDeva ? raw : iastToDevanagariSync(iast);
  return {
    query: raw,
    native,
    translit: iast,
    stripped: iast,
    hk: iastToHk(iast),
    slp1: iastToSlp1(iast),
  };
}

function getDraftTestUrl(urlTemplate: string): string | null {
  const rendered = renderDictionaryUrl(
    urlTemplate,
    buildDictTestTokens(dictLang.value),
  );
  if (!rendered) return null;
  return adaptDictionaryUrlForRuntime(rendered, isTauri.value).url;
}

function saveDraftDictLinks() {
  dictLinksError.value = "";
  dictLinksNotice.value = "";
  for (const item of dictLinkDrafts.value) {
    const label = item.label.trim();
    const url = item.urlTemplate.trim();
    if (!label) {
      dictLinksError.value = t("dict.linksErrorMissingLabel");
      return;
    }
    if (!isValidDictionaryUrlTemplate(url)) {
      dictLinksError.value = t("dict.linksErrorInvalidUrl", { label });
      return;
    }
  }
  saveDictionaryLinkTemplates(dictLang.value, dictLinkDrafts.value);
  dictLinksNotice.value = t("dict.linksSaved");
  if (dictResults.value.length > 0 && dictQuery.value.trim()) {
    void performDictSearch();
  }
}

function handleResetDictLinks() {
  resetDictionaryLinkTemplates(dictLang.value);
  dictLinksNotice.value = t("dict.linksResetDone");
  loadDictLinkDrafts();
  if (dictResults.value.length > 0 && dictQuery.value.trim()) {
    void performDictSearch();
  }
}

function selectDictLang(lang: string) {
  dictSearchSeq += 1;
  dictLang.value = lang;
  dictLoading.value = false;
  dictResults.value = [];
}

watch(dictLang, () => {
  dictLinksNotice.value = "";
  dictLinksError.value = "";
  if (dictLinksEditorOpen.value) {
    loadDictLinkDrafts();
  }
});

watch(dictionaryLinksVersion, () => {
  if (dictLinksEditorOpen.value) {
    loadDictLinkDrafts();
  }
});

async function performDictSearch() {
  const query = dictQuery.value.trim();
  if (!query) return;
  const seq = ++dictSearchSeq;
  dictLoading.value = true;
  try {
    const provider = getDictionaryProvider(dictLang.value);
    const results = await provider.lookup(query);
    if (seq !== dictSearchSeq) return;
    dictResults.value = results;
  } finally {
    if (seq === dictSearchSeq) {
      dictLoading.value = false;
    }
  }
}
</script>

<style scoped>
.alexis-app {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-base);
  color: var(--text-primary);
}

/* Header */
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  padding: 0.75rem 1.5rem;
  padding-top: max(0.75rem, env(safe-area-inset-top, 0px));
  padding-left: max(1.5rem, env(safe-area-inset-left, 0px));
  padding-right: max(1.5rem, env(safe-area-inset-right, 0px));
  background-color: var(--header-bg);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border-subtle);
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.header-logo {
  height: 2.1rem;
  border-radius: 4px;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.18));
}

.header-title {
  font-size: 1.25rem;
  margin: 0;
  line-height: 1.2;
}

.header-tagline {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.header-nav {
  display: flex;
  gap: 0.5rem;
}

.nav-btn {
  padding: 0.4rem 0.85rem;
  border-radius: 6px;
  font-size: 0.88rem;
  color: var(--text-secondary);
  transition: all 0.15s ease;
}

.nav-btn:hover {
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.nav-btn.active {
  background-color: var(--accent-gold);
  color: #ffffff;
  font-weight: 500;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.platform-badge {
  font-size: 0.7rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  color: var(--text-muted);
}

.lang-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.35rem 0.55rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  transition: border-color 0.15s ease;
}

.lang-toggle:hover {
  border-color: var(--accent-gold);
}

.lang-toggle .lang-active {
  color: var(--accent-gold);
  font-weight: 700;
}

.lang-toggle .lang-sep {
  opacity: 0.45;
}

.theme-toggle {
  padding: 0.35rem 0.6rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  font-size: 0.9rem;
}

/* Embedded Compact Header */
.embedded-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 1rem;
  background-color: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}

.embed-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
}

.embed-logo {
  height: 1.5rem;
}

.embed-sub {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.embed-switch-btn {
  font-size: 0.8rem;
  padding: 0.25rem 0.6rem;
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
}

/* Main Content */
.app-main {
  flex: 1;
  max-width: 54rem;
  width: 100%;
  margin: 0 auto;
  padding: 1.5rem 1rem;
  padding-bottom: max(1.5rem, env(safe-area-inset-bottom, 0px));
  padding-left: max(1rem, env(safe-area-inset-left, 0px));
  padding-right: max(1rem, env(safe-area-inset-right, 0px));
}

.app-main-wide {
  max-width: 75rem;
}

/* Trainer View */
.trainer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.25rem;
  font-size: 0.88rem;
  min-height: 2.2rem;
}

.trainer-context {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 500;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
}

.context-corpus {
  flex-shrink: 0;
  color: var(--text-primary);
  font-weight: 600;
}

.context-sep {
  flex-shrink: 0;
  color: var(--text-muted);
}

.context-volumes {
  color: var(--accent-gold);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trainer-controls {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-shrink: 0;
}

.direction-toggle-btn,
.shuffle-toggle-btn,
.explorer-jump-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.35rem 0.75rem;
  height: 32px;
  border-radius: 6px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  box-sizing: border-box;
}

.direction-toggle-btn:hover,
.shuffle-toggle-btn:hover,
.explorer-jump-btn:hover {
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

.explorer-jump-icon {
  font-size: 0.9rem;
  line-height: 1;
}

.explorer-jump-badge {
  letter-spacing: 0.02em;
}

.direction-swap-icon {
  font-size: 0.95rem;
  color: var(--accent-gold);
}

.direction-badge {
  letter-spacing: 0.02em;
}

.shuffle-toggle-btn.active {
  background-color: var(--bg-surface);
  border-color: var(--accent-gold);
  color: var(--accent-gold);
  box-shadow: 0 0 0 1px var(--accent-gold) inset;
}

.shuffle-icon {
  font-size: 0.9rem;
  line-height: 1;
}

.trainer-counter {
  color: var(--text-muted);
  font-size: 0.82rem;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  padding-left: 0.35rem;
}

/* Card */
.study-card {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  box-shadow: var(--card-shadow);
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  position: relative;
  min-height: 22rem;
  justify-content: space-between;
}

.card-top {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  justify-content: flex-start;
  margin-bottom: 1rem;
}

.box-badge,
.volume-badge,
.pos-badge,
.gender-badge {
  font-size: 0.75rem;
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
  background-color: var(--bg-surface);
  color: var(--text-muted);
  border: 1px solid var(--border-subtle);
}

.box-badge {
  background-color: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
}

.pos-badge {
  font-weight: 500;
  color: var(--text-secondary);
}

.gender-badge {
  font-weight: 600;
}

.gender-badge.gender-m,
.def-gender-pill.gender-m {
  background-color: var(--gender-m-bg);
  color: var(--gender-m-text);
  border-color: var(--gender-m-border);
}

.gender-badge.gender-f,
.def-gender-pill.gender-f {
  background-color: var(--gender-f-bg);
  color: var(--gender-f-text);
  border-color: var(--gender-f-border);
}

.gender-badge.gender-n,
.def-gender-pill.gender-n {
  background-color: var(--gender-n-bg);
  color: var(--gender-n-text);
  border-color: var(--gender-n-border);
}

.gender-badge.gender-m-f,
.def-gender-pill.gender-m-f {
  background-color: var(--bg-surface);
  color: var(--accent-gold);
  border-color: var(--accent-gold);
}

.gender-badge.gender-prompt {
  border-style: dashed;
  color: var(--text-muted);
  background-color: var(--bg-surface);
}

.native-script-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
  margin: 0.5rem 0;
}

.native-script {
  font-size: 3.2rem;
  color: var(--text-primary);
  line-height: 1.2;
}

.btn-audio-speak {
  width: 42px;
  height: 42px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--accent-gold);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  box-shadow: 0 2px 6px rgba(3, 25, 46, 0.06);
}

.btn-audio-speak .speaker-icon {
  width: 20px;
  height: 20px;
}

.btn-audio-speak:hover {
  background-color: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
  transform: scale(1.06);
}

.transliteration {
  font-size: 1.25rem;
  color: var(--accent-gold);
  margin-bottom: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
}

.de-prompt {
  margin: 1.5rem 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}

.de-prompt-meanings {
  font-family: var(--font-serif);
  font-size: 2.2rem;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
}

.de-prompt-item {
  display: block;
}

.de-prompt-notes {
  font-size: 0.92rem;
  color: var(--text-muted);
}

.toggle-translit-btn {
  font-size: 0.75rem;
  color: var(--text-muted);
  text-decoration: underline;
}

.card-actions-reveal {
  margin-top: 1.5rem;
}

.btn-reveal {
  background-color: var(--text-primary);
  color: var(--bg-base);
  padding: 0.75rem 1.75rem;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  transition: opacity 0.15s ease;
}

.btn-reveal:hover {
  opacity: 0.9;
}

/* Back Side */
.card-back {
  width: 100%;
  border-top: 1px dashed var(--border-subtle);
  padding-top: 1.5rem;
  margin-top: 1rem;
}

.target-reveal-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.target-reveal-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin: 0.5rem 0 1rem;
}

.target-reveal-de {
  font-size: 1.1rem;
  color: var(--text-muted);
  font-family: var(--font-serif);
  font-style: italic;
}

.def-meaning {
  font-size: 1.4rem;
  font-family: var(--font-serif);
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 0.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.def-gender-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.95rem;
  font-family: var(--font-sans);
  font-weight: 700;
  padding: 0.15rem 0.55rem;
  border-radius: 4px;
  border: 1px solid transparent;
}

.def-notes {
  font-size: 0.88rem;
  color: var(--text-muted);
}

/* Hindi Grammar Section (Noun Declension & Verb Paradigms) */
.grammar-section {
  margin-top: 1.25rem;
  width: 100%;
  text-align: left;
}

.grammar-box {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.grammar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 0.9rem;
  background: rgba(0, 0, 0, 0.02);
  cursor: pointer;
  border-bottom: 1px solid var(--border-subtle);
  user-select: none;
  gap: 0.5rem;
}

[data-theme="dark"] .grammar-header {
  background: rgba(255, 255, 255, 0.03);
}

.grammar-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-primary);
  flex-wrap: wrap;
}

.grammar-icon {
  font-size: 1rem;
}

.grammar-name {
  color: var(--text-primary);
}

.grammar-toggle-btn {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 0.25rem 0.55rem;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.grammar-toggle-btn:hover {
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

.grammar-content {
  padding: 0.85rem;
}

/* Noun Declension Table */
.declension-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.declension-table th {
  text-align: left;
  padding: 0.45rem 0.6rem;
  border-bottom: 2px solid var(--border-subtle);
  color: var(--text-muted);
  font-weight: 600;
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.declension-table td {
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.declension-table tr:last-child td {
  border-bottom: none;
}

.cell-kasus {
  color: var(--text-primary);
  width: 30%;
}

.kasus-sub {
  display: block;
  font-size: 0.7rem;
  color: var(--text-muted);
  font-weight: normal;
  margin-top: 0.1rem;
}

.cell-form {
  line-height: 1.3;
}

.cell-form .form-deva {
  display: block;
  font-family: var(--font-deva);
  font-size: 1.15rem;
  color: var(--text-primary);
}

.cell-form .form-translit {
  display: block;
  font-size: 0.8rem;
  color: var(--accent-gold);
  font-style: italic;
}

.grammar-rule-hint {
  margin-top: 0.75rem;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--text-secondary);
  background: rgba(180, 83, 9, 0.06);
  padding: 0.55rem 0.75rem;
  border-radius: 6px;
  border-left: 3px solid var(--accent-gold);
}

.hint-sub {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: var(--text-muted);
}

/* Ergative & Verb Badges */
.ne-badge,
.ne-badge-top {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  letter-spacing: 0.02em;
}

.ne-badge-top {
  margin-left: 0.25rem;
}

.badge-transitive {
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

[data-theme="dark"] .badge-transitive {
  background: #064e3b;
  color: #86efac;
  border-color: #059669;
}

.badge-intransitive {
  background: #e0f2fe;
  color: #0369a1;
  border: 1px solid #bae6fd;
}

[data-theme="dark"] .badge-intransitive {
  background: #082f49;
  color: #7dd3fc;
  border-color: #0284c7;
}

.badge-special {
  background: #f3e8ff;
  color: #6b21a8;
  border: 1px solid #e9d5ff;
}

[data-theme="dark"] .badge-special {
  background: #3b0764;
  color: #d8b4fe;
  border-color: #7e22ce;
}

.ne-explanation-box {
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--text-secondary);
  background: rgba(3, 25, 46, 0.03);
  padding: 0.55rem 0.75rem;
  border-radius: 6px;
  border-left: 3px solid #2563eb;
  margin-bottom: 0.75rem;
}

[data-theme="dark"] .ne-explanation-box {
  background: rgba(255, 255, 255, 0.04);
  border-left-color: #3b82f6;
}

/* Verb Grid */
.verb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.65rem;
}

.verb-cell {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.55rem 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.verb-cell-wide {
  grid-column: 1 / -1;
}

.verb-label {
  font-size: 0.72rem;
  color: var(--text-muted);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.verb-deva {
  font-family: var(--font-deva);
  font-size: 1.05rem;
  color: var(--text-primary);
  line-height: 1.3;
}

.verb-translit {
  font-size: 0.8rem;
  color: var(--accent-gold);
  font-style: italic;
}

.card-tags {
  margin-top: 0.75rem;
  display: flex;
  justify-content: center;
  gap: 0.4rem;
}

.tag-pill {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.card-user-note-box {
  margin-top: 0.9rem;
  text-align: left;
}

.user-note-display {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0.85rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
}

.user-note-text {
  font-size: 0.88rem;
  color: var(--text-secondary);
  line-height: 1.45;
  white-space: pre-wrap;
}

.user-note-empty {
  display: flex;
  justify-content: center;
}

.btn-note-inline {
  font-size: 0.78rem;
  color: var(--accent-gold);
  padding: 0.2rem 0.45rem;
  border-radius: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-note-inline:hover {
  background-color: var(--bg-surface);
  text-decoration: underline;
}

.user-note-editor {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.65rem;
}

.user-note-textarea {
  width: 100%;
  padding: 0.5rem 0.65rem;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 0.9rem;
  line-height: 1.4;
  resize: vertical;
}

.user-note-textarea:focus {
  outline: none;
  border-color: var(--accent-gold);
}

.user-note-actions {
  margin-top: 0.45rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.user-note-hint {
  font-size: 0.74rem;
  color: var(--text-muted);
}

.user-note-btns {
  display: flex;
  gap: 0.4rem;
}

.btn-outline-xs,
.btn-primary-xs {
  padding: 0.28rem 0.65rem;
  border-radius: 5px;
  font-size: 0.8rem;
  font-weight: 500;
}

.btn-outline-xs {
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  background-color: var(--bg-surface-elevated);
}

.btn-primary-xs {
  background-color: var(--accent-gold);
  color: #ffffff;
}

/* Leitner 5-Box Shelf */
.leitner-shelf {
  margin-top: 1.5rem;
  padding: 0.65rem 0.75rem;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  width: 100%;
}

.leitner-shelf-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.4rem 0.75rem;
}

.leitner-shelf-title {
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.leitner-shelf-hint {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.leitner-slots-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.45rem;
  margin-top: 0.45rem;
}

.leitner-slot {
  padding: 0.4rem 0.45rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  text-align: left;
  transition:
    border-color 0.12s ease,
    background-color 0.12s ease,
    transform 0.12s ease;
}

.leitner-slot.is-current {
  border-color: var(--accent-gold);
  box-shadow: inset 0 0 0 1px var(--accent-gold);
}

.leitner-slot.is-target {
  transform: translateY(-1px);
}

.leitner-slot.is-target.tone-again {
  border-color: var(--btn-again);
  box-shadow: inset 0 0 0 1px var(--btn-again);
}

.leitner-slot.is-target.tone-hard {
  border-color: var(--btn-hard);
  box-shadow: inset 0 0 0 1px var(--btn-hard);
}

.leitner-slot.is-target.tone-good {
  border-color: var(--btn-good);
  box-shadow: inset 0 0 0 1px var(--btn-good);
}

.leitner-slot.is-target.tone-easy {
  border-color: var(--btn-easy);
  box-shadow: inset 0 0 0 1px var(--btn-easy);
}

.leitner-slot-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.2rem;
}

.leitner-slot-num {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-primary);
}

.leitner-slot-state {
  font-size: 0.66rem;
  font-weight: 700;
  white-space: nowrap;
}

.leitner-slot-state.state-current {
  color: var(--accent-gold);
}

.leitner-slot.tone-again .leitner-slot-state {
  color: var(--btn-again);
}

.leitner-slot.tone-hard .leitner-slot-state {
  color: var(--btn-hard);
}

.leitner-slot.tone-good .leitner-slot-state {
  color: var(--btn-good);
}

.leitner-slot.tone-easy .leitner-slot-state {
  color: var(--btn-easy);
}

.leitner-slot-interval {
  margin-top: 0.15rem;
  font-size: 0.68rem;
  color: var(--text-muted);
}

/* Rating Bar */
.rating-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
  margin-top: 0.65rem;
  width: 100%;
}

@media (max-width: 640px) {
  .rating-bar {
    grid-template-columns: repeat(2, 1fr);
  }
  .leitner-slot {
    padding: 0.32rem 0.3rem;
  }
  .leitner-slot-num {
    font-size: 0.7rem;
  }
  .leitner-slot-state {
    font-size: 0.58rem;
  }
}

.rate-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  transition: transform 0.1s ease;
}

.rate-btn:hover {
  transform: translateY(-2px);
}

.rate-num {
  font-size: 0.75rem;
  font-weight: bold;
  opacity: 0.7;
}

.rate-label {
  font-size: 0.95rem;
  font-weight: 600;
  margin: 0.2rem 0;
}

.rate-sub {
  font-size: 0.7rem;
  color: var(--text-muted);
}

.btn-again .rate-label { color: var(--btn-again); }
.btn-hard .rate-label { color: var(--btn-hard); }
.btn-good .rate-label { color: var(--btn-good); }
.btn-easy .rate-label { color: var(--btn-easy); }

/* Empty Queue */
.empty-queue-card {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 3rem 2rem;
  text-align: center;
}

.empty-icon {
  font-size: 3rem;
  color: var(--accent-gold);
  margin-bottom: 1rem;
}

.empty-actions {
  display: flex;
  justify-content: center;
  gap: 1rem;
  margin-top: 1.5rem;
}

/* Corpora View */
.view-desc {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-top: 0.25rem;
  margin-bottom: 1.5rem;
}

.corpora-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.lang-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.lang-filter-pill {
  padding: 0.4rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-secondary);
  font-size: 0.85rem;
  font-weight: 500;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.lang-filter-pill:hover {
  border-color: var(--accent-gold);
}

.lang-filter-pill.active {
  background-color: var(--accent-gold);
  border-color: var(--accent-gold);
  color: #ffffff;
}

.corpus-selector-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.corpus-card {
  background-color: var(--bg-surface-elevated);
  border: 2px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.25rem;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.corpus-card.selected {
  border-color: var(--accent-gold);
}

.corpus-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.75rem;
  color: var(--text-muted);
  margin-bottom: 0.5rem;
}

.corpus-card-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.corpus-delete-btn {
  padding: 0.15rem 0.3rem;
  border-radius: 4px;
  font-size: 0.82rem;
  line-height: 1;
  opacity: 0.7;
  transition:
    opacity 0.15s ease,
    background-color 0.15s ease;
}

.corpus-delete-btn:hover {
  opacity: 1;
  background-color: var(--bg-surface);
}

.corpus-license-row {
  margin-top: 0.65rem;
}

.corpus-license-pill {
  display: inline-block;
  font-size: 0.72rem;
  color: var(--text-muted);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 0.12rem 0.45rem;
}

.corpus-attribution-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  align-items: baseline;
  font-size: 0.8rem;
  color: var(--text-muted);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  margin-bottom: 1rem;
}

.create-corpus-form {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-bottom: 1rem;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--text-secondary);
  font-weight: 500;
}

.form-input {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.92rem;
}

.form-input:focus {
  outline: none;
  border-color: var(--accent-gold);
}

.volume-selection-panel {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.5rem;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  margin-bottom: 1rem;
}

.panel-header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.volumes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.volume-checkbox-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  padding: 0.75rem 1rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  cursor: pointer;
}

.volume-checkbox-card.checked {
  border-color: var(--accent-gold);
}

.vol-info {
  flex: 1;
  min-width: 0;
}

.vol-title {
  font-weight: 500;
  display: block;
}

.vol-meta {
  font-size: 0.75rem;
  color: var(--text-muted);
  display: flex;
  gap: 0.35rem;
  margin-top: 0.2rem;
}

.vol-count {
  font-weight: 600;
  color: var(--accent-gold);
}

.vol-level {
  color: var(--text-muted);
}

/* Lessons Subpanel */
.lessons-subpanel {
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px dashed var(--border-subtle);
}

.subpanel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  margin-bottom: 0.75rem;
}

.subpanel-header h4 {
  font-size: 0.9rem;
  font-family: var(--font-sans);
  color: var(--text-secondary);
}

.lesson-volume-group + .lesson-volume-group {
  margin-top: 1.1rem;
}

.lesson-volume-group-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin-bottom: 0.5rem;
  padding-bottom: 0.25rem;
  border-bottom: 1px solid var(--border-subtle);
}

.lesson-volume-group-title {
  font-family: var(--font-serif);
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--text-primary);
}

.lesson-volume-group-level {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.lessons-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(255px, 100%), 1fr));
  gap: 0.6rem;
  margin-bottom: 0.5rem;
}

.lesson-checkbox-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  min-width: 0;
  padding: 0.6rem 0.75rem;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}

.lesson-checkbox-card:hover {
  border-color: var(--accent-gold);
}

.lesson-checkbox-card.checked {
  background-color: var(--bg-surface-elevated);
  border-color: var(--accent-gold);
  box-shadow: 0 1px 4px rgba(180, 83, 9, 0.12);
}

.les-checkbox-wrap {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  cursor: pointer;
  flex: 1;
  min-width: 0;
}

.les-checkbox-wrap input[type="checkbox"] {
  margin-top: 0.15rem;
}

.btn-tsv-export {
  flex-shrink: 0;
  padding: 0.25rem 0.5rem;
  font-size: 0.74rem;
  font-weight: 600;
  border-radius: 4px;
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.btn-tsv-export:hover {
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
}

.btn-link.highlight-action {
  color: var(--accent-gold);
  font-weight: 600;
}

.les-info {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  min-width: 0;
  flex: 1;
}

.les-title {
  font-size: 0.86rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--text-primary);
  overflow-wrap: break-word;
}

.les-count {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--accent-gold);
  white-space: nowrap;
}

.filter-options {
  display: flex;
  gap: 1.5rem;
  flex-wrap: wrap;
  margin-top: 1.25rem;
  margin-bottom: 0.5rem;
}

.checkbox-inline {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
  cursor: pointer;
  user-select: none;
}

.checkbox-inline input[type="checkbox"],
.volume-checkbox-card input[type="checkbox"],
.lesson-checkbox-card input[type="checkbox"] {
  cursor: pointer;
  flex-shrink: 0;
  width: 1.05rem;
  height: 1.05rem;
  accent-color: var(--accent-gold);
}

.start-session-bar {
  margin-top: 1.5rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.explorer-quick-btn {
  padding: 0.75rem 1.25rem;
  font-size: 1rem;
  font-weight: 500;
  border-radius: 6px;
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  cursor: pointer;
  transition: all 0.2s ease;
}

.explorer-quick-btn:hover:not(:disabled) {
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

/* Dictionary */
.dict-controls-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
}

.dict-provider-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0;
}

.dict-translit-bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.dict-translit-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.68rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, "Liberation Mono",
    monospace;
  font-size: 0.78rem;
  line-height: 1.2;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.1s ease;
}

.dict-translit-btn:hover {
  background-color: var(--bg-surface);
  border-color: var(--accent-gold);
}

.dict-translit-btn:active {
  transform: scale(0.97);
}

.translit-tag-iast {
  color: var(--accent-gold);
  font-weight: 600;
}

.translit-tag-hk {
  color: #059669;
  font-weight: 600;
}

[data-theme="dark"] .translit-tag-hk {
  color: #34d399;
}

.translit-tag-beta {
  color: #2563eb;
  font-weight: 600;
}

[data-theme="dark"] .translit-tag-beta {
  color: #60a5fa;
}

.translit-arrow {
  color: var(--text-muted);
}

.translit-tag-native,
.translit-tag-deva {
  color: #b22222;
  font-weight: 700;
  font-size: 0.92rem;
}

[data-theme="dark"] .translit-tag-native,
[data-theme="dark"] .translit-tag-deva {
  color: #ff6b6b;
}

.translit-kbd {
  font-size: 0.68rem;
  color: var(--text-muted);
  opacity: 0.8;
}

.dict-provider-btn {
  padding: 0.45rem 0.9rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-secondary);
  font-size: 0.9rem;
  cursor: pointer;
}

.dict-provider-btn.active {
  border-color: var(--accent-gold);
  color: var(--accent-gold);
  font-weight: 600;
}

.dict-search-box {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.dict-input {
  flex: 1;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
  font-size: 1rem;
}

.dict-card {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 1rem;
}

.dict-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.dict-translit {
  font-weight: 400;
  font-size: 0.95rem;
  color: var(--text-muted);
}

.dict-source {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.dict-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-subtle);
}

.dict-link {
  color: var(--accent-gold);
  font-size: 0.85rem;
  text-decoration: none;
}

.dict-translit-row-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.dict-links-panel {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.25rem;
}

.dict-links-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-bottom: 0.65rem;
}

.dict-links-panel-head h4 {
  margin: 0;
  font-size: 0.98rem;
  color: var(--text-primary);
}

.dict-links-panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.dict-links-action-btn {
  padding: 0.32rem 0.65rem;
  font-size: 0.8rem;
}

.dict-links-placeholders {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.45rem;
  margin-bottom: 0.8rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.dict-placeholder-chip {
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--accent-gold);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, "Liberation Mono",
    monospace;
  font-size: 0.76rem;
}

.dict-links-static-note {
  color: var(--text-muted);
}

.dict-links-inline-note {
  margin: 0 0 0.8rem;
  padding: 0.45rem 0.7rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--text-secondary);
}

.dict-links-feedback {
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  font-size: 0.85rem;
  margin-bottom: 0.75rem;
}

.dict-links-feedback.error {
  border: 1px solid #dc2626;
  color: #dc2626;
  background-color: rgba(220, 38, 38, 0.08);
}

[data-theme="dark"] .dict-links-feedback.error {
  color: #fca5a5;
  border-color: #f87171;
}

.dict-links-feedback.success {
  border: 1px solid var(--accent-gold);
  color: var(--accent-gold);
  background-color: var(--bg-surface);
}

.dict-links-empty {
  padding: 0.75rem 0;
  color: var(--text-muted);
  font-size: 0.9rem;
}

.dict-links-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.dict-link-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.dict-link-check {
  width: 1.05rem;
  height: 1.05rem;
  accent-color: var(--accent-gold);
  cursor: pointer;
}

.dict-link-input-label,
.dict-link-input-url {
  padding: 0.42rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.85rem;
}

.dict-link-input-label {
  flex: 1 1 11rem;
  min-width: 9rem;
}

.dict-link-input-url {
  flex: 2 1 18rem;
  min-width: 12rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, "Liberation Mono",
    monospace;
  font-size: 0.8rem;
}

.dict-link-input-url.is-invalid {
  border-color: #dc2626;
}

.dict-link-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.45rem;
  font-size: 0.85rem;
  text-decoration: none;
}

.dict-link-icon-btn.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.dict-links-panel-foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.85rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-subtle);
}

.runtime-mode-pill {
  font-size: 0.78rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-muted);
}

.desktop-update-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 1.5rem;
  background-color: var(--bg-surface-elevated);
  border-bottom: 1px solid var(--accent-gold);
}

.desktop-update-text {
  font-size: 0.9rem;
  color: var(--text-primary);
}

.desktop-update-error {
  color: var(--btn-again);
  font-weight: 500;
}

.desktop-update-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.desktop-update-modal-box {
  margin-bottom: 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--border-subtle);
}

.desktop-update-help-box {
  margin: 0.75rem 0 1.25rem;
}

.release-notes-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-top: 0.6rem;
}

.release-note-card {
  padding: 0.85rem 1rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
}

.release-note-card h6 {
  margin: 0 0 0.45rem;
  font-size: 0.95rem;
  color: var(--accent-gold);
}

/* Stats */
.stats-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.stats-subhead {
  margin: 1.35rem 0 0.65rem;
  font-family: var(--font-serif);
  font-size: 1.05rem;
  color: var(--text-primary);
}

.stats-boxes-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.85rem;
}

@media (max-width: 768px) {
  .stats-boxes-grid {
    grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  }
}

.stat-card {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.25rem;
  text-align: center;
}

.stat-box-card {
  padding: 1rem 0.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
}

.stat-box-title {
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--accent-gold);
}

.stat-card.highlight {
  border-color: var(--accent-gold);
}

.stat-val {
  display: block;
  font-size: 2.2rem;
  font-family: var(--font-serif);
  font-weight: 600;
  color: var(--text-primary);
}

.stat-lbl {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.stat-sub {
  font-size: 0.72rem;
  color: var(--text-secondary);
}

/* Common Buttons */
.btn-primary {
  background-color: var(--accent-gold);
  color: #ffffff;
  padding: 0.65rem 1.25rem;
  border-radius: 6px;
  font-weight: 500;
  transition: background-color 0.15s ease;
}

.btn-primary:hover {
  background-color: var(--accent-gold-hover);
}

.btn-outline {
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 0.65rem 1.25rem;
  border-radius: 6px;
}

.btn-link {
  color: var(--accent-gold);
  font-size: 0.85rem;
  text-decoration: underline;
  cursor: pointer;
}

.upload-label {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.import-notice-banner {
  background-color: var(--bg-surface);
  border: 1px solid var(--accent-gold);
  color: var(--accent-gold);
  padding: 0.5rem 1rem;
  border-radius: 6px;
  font-size: 0.88rem;
  font-weight: 500;
  margin-bottom: 1rem;
}

.lookup-stats-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.lookup-stat-pill {
  font-size: 0.82rem;
  font-weight: 600;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.lookup-stat-pill.matched {
  border-color: var(--btn-easy);
  color: var(--btn-easy);
}

.lookup-stat-pill.ambiguous {
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

.lookup-stat-pill.unmatched {
  border-color: var(--btn-again);
  color: var(--btn-again);
}

.lookup-section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.lookup-section h4 {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--text-primary);
}

.lookup-ambiguous-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 220px;
  overflow-y: auto;
}

.lookup-ambiguous-row {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.5rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
}

.lookup-ambiguous-lemma {
  font-size: 0.88rem;
  color: var(--text-primary);
}

.lookup-ambiguous-lemma small {
  color: var(--text-muted);
}

.lookup-ambiguous-select {
  font-size: 0.84rem;
}

.lookup-unmatched-box {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  max-height: 150px;
  overflow-y: auto;
  padding: 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
}

.lookup-unmatched-chip {
  font-size: 0.78rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface-elevated);
  color: var(--text-secondary);
}

/* Modals (Help & Offline/Download) */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(3, 25, 46, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-box {
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  max-width: 680px;
  width: 100%;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.25);
  overflow: hidden;
}

/* VitePress-Style Help Modal Layout */
.modal-box.help-modal-doc {
  max-width: 1060px;
  width: 95vw;
  height: 86vh;
  max-height: 86vh;
}

.doc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  flex-shrink: 0;
}

.doc-header-title {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.doc-badge {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 0.18rem 0.45rem;
  border-radius: 4px;
  background-color: var(--accent-gold);
  color: #ffffff;
}

.doc-header-title h3 {
  font-family: var(--font-serif);
  font-size: 1.2rem;
  margin: 0;
  color: var(--text-primary);
}

.doc-layout {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* Linke VitePress-Seitenleiste */
.doc-sidebar {
  width: 280px;
  flex-shrink: 0;
  background-color: var(--bg-surface);
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow-y: auto;
}

.doc-sidebar-group {
  padding: 1rem 0.75rem;
}

.doc-group-title {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  padding: 0 0.5rem 0.65rem;
  display: block;
}

.doc-nav-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.doc-nav-item {
  border-radius: 6px;
}

.doc-nav-btn {
  width: 100%;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 0.55rem 0.65rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--text-secondary);
  font-size: 0.86rem;
  line-height: 1.35;
  transition: all 0.15s ease;
}

.doc-nav-num {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 600;
  flex-shrink: 0;
}

.doc-nav-label {
  flex: 1;
}

.doc-nav-btn:hover {
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
}

.doc-nav-item.active .doc-nav-btn {
  background-color: var(--bg-surface-elevated);
  color: var(--accent-gold);
  border-color: var(--border-subtle);
  font-weight: 600;
}

.doc-nav-item.active .doc-nav-num {
  background-color: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
}

.doc-sidebar-footer {
  padding: 0.85rem 1rem;
  border-top: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}

.doc-version-tag {
  font-size: 0.74rem;
  color: var(--text-muted);
}

/* Rechter VitePress-Lesebereich */
.doc-content {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 1.75rem 2.25rem;
  background-color: var(--bg-surface-elevated);
}

.doc-section {
  max-width: 54rem;
  margin: 0 auto;
}

.doc-crumb {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent-gold);
  margin-bottom: 0.4rem;
}

.doc-section h4 {
  font-family: var(--font-serif);
  font-size: 1.35rem;
  color: var(--text-primary);
  margin: 0 0 1rem;
  line-height: 1.3;
}

.doc-callout {
  background-color: var(--bg-surface);
  border-left: 3px solid var(--accent-gold);
  padding: 0.75rem 1rem;
  border-radius: 0 6px 6px 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 1rem 0;
}

@media (max-width: 768px) {
  .doc-layout {
    flex-direction: column;
  }
  .doc-sidebar {
    width: 100%;
    max-height: 160px;
    border-right: none;
    border-bottom: 1px solid var(--border-subtle);
  }
  .doc-content {
    padding: 1.25rem;
  }
  .translit-kbd {
    display: none;
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.15rem 1.5rem;
  border-bottom: 1px solid var(--border-subtle);
}

.modal-header h3 {
  font-family: var(--font-serif);
  font-size: 1.25rem;
  margin: 0;
  color: var(--text-primary);
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 1.25rem;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  transition: color 0.15s ease;
}

.modal-close-btn:hover {
  color: var(--text-primary);
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.modal-body h4 {
  font-family: var(--font-serif);
  font-size: 1.05rem;
  color: var(--text-primary);
  margin-top: 0.5rem;
  margin-bottom: 0.25rem;
}

.modal-text {
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text-secondary);
  margin: 0;
}

.help-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  margin: 0.5rem 0 1rem;
  text-align: left;
}

.help-table th,
.help-table td {
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid var(--border-subtle);
}

.help-table th {
  background-color: var(--bg-surface);
  color: var(--text-muted);
  font-weight: 600;
}

.help-table td {
  color: var(--text-primary);
}

.help-list {
  margin: 0.25rem 0 0.5rem 1.25rem;
  padding: 0;
  font-size: 0.9rem;
  line-height: 1.6;
  color: var(--text-secondary);
}

.offline-status-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1rem;
  border-radius: 8px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

.offline-status-banner p {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-top: 0.35rem;
  flex-shrink: 0;
}

.status-dot.green {
  background-color: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
}

.modal-btn-row {
  margin: 0.75rem 0;
}

.download-actions-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.download-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  box-sizing: border-box;
  margin: 0;
  padding: 0.7rem 1rem;
  font: inherit;
  font-size: 0.9rem;
  line-height: 1.3;
  font-weight: 500;
  cursor: pointer;
  text-align: center;
  background-color: var(--bg-surface);
}

.download-btn:hover {
  border-color: var(--accent-gold);
}

.pwa-audio-cache-box {
  padding: 0.9rem 1rem;
  border-radius: 8px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

.pwa-audio-cache-box h4 {
  margin-top: 0;
}

.pwa-audio-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.pwa-audio-notice {
  margin-top: 0.35rem;
  color: var(--accent-gold);
  font-weight: 500;
}

@media (max-width: 768px) {
  .app-header {
    padding: 0.65rem 0.9rem;
    padding-top: max(0.65rem, env(safe-area-inset-top, 0px));
    padding-left: max(0.9rem, env(safe-area-inset-left, 0px));
    padding-right: max(0.9rem, env(safe-area-inset-right, 0px));
  }
  .header-nav {
    order: 3;
    width: 100%;
    flex-wrap: wrap;
    gap: 0.35rem;
    padding-top: 0.25rem;
    border-top: 1px solid var(--border-subtle);
  }
  .nav-btn {
    flex: 1 1 auto;
    text-align: center;
    padding: 0.45rem 0.6rem;
    font-size: 0.85rem;
  }
  .header-right {
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .trainer-header {
    flex-direction: column;
    align-items: stretch;
    gap: 0.65rem;
  }
  .trainer-controls {
    flex-wrap: wrap;
    justify-content: space-between;
  }
  .study-card {
    padding: 1.35rem 1rem;
    min-height: 18rem;
  }
  .card-top {
    flex-wrap: wrap;
  }
  .modal-backdrop {
    padding: 0.5rem;
    padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px));
  }
  .modal-box {
    max-height: 92dvh;
  }
  .modal-box.help-modal-doc {
    width: 100%;
    height: 92dvh;
    max-height: 92dvh;
  }
}

@media (hover: none) and (pointer: coarse) {
  .translit-kbd,
  .rate-num {
    display: none;
  }
}
</style>
