<template>
  <section class="vocabulary-explorer" :class="{ 'interlinear-active': interlinearMode }">
    <!-- Explorer Header & Summary -->
    <div class="explorer-header">
      <div class="header-titles">
        <h2>{{ t("explorer.title") }}</h2>
        <p class="header-desc">
          {{ t("explorer.descPrefix") }}<strong>{{ corpusTitle }}</strong>{{ t("explorer.descSuffix") }}
        </p>
        <p v-if="!canEditCorpora" class="readonly-mode-hint">
          {{ t("explorer.readonlyPrefix") }}
          <button type="button" class="btn-inline-link" @click="emit('open-install-info')">{{ t("explorer.readonlyBtn") }}</button>.
        </p>
      </div>

      <!-- Quick Action: Practice filtered set in Trainer -->
      <div class="header-actions">
        <button
          class="btn-practice-selection"
          :disabled="filteredEntries.length === 0"
          @click="practiceFilteredSelection"
          :title="t('explorer.practiceTitle')"
        >
          {{ t("explorer.practiceBtn", { count: filteredEntries.length }) }}
        </button>
        <button
          v-if="canEditCorpora && !isReviewMode"
          type="button"
          class="btn-copy-tsv"
          :disabled="copySelectionCount === 0"
          @click="openCopySelectionModal"
          :title="t('explorer.copyToCorpusTitle')"
        >
          {{ t("explorer.copyToCorpusBtn", { count: copySelectionCount }) }}
        </button>
        <button
          v-if="canEditCorpora && !isReviewMode"
          type="button"
          class="btn-copy-tsv"
          @click="openAddEntryModal"
          :title="isHindi ? t('explorer.addWordTitleHindi') : t('explorer.addWordTitleGeneric')"
        >
          {{ t("explorer.addWordBtn") }}
        </button>
        <button
          v-if="canEditCorpora"
          class="btn-copy-tsv"
          :disabled="filteredEntries.length === 0 || auditRunning"
          @click="runOnlineAudit"
          :title="t('explorer.onlineAuditTitle', { auditLabel: langProfile.auditLabel })"
        >
          {{ t("explorer.onlineAuditBtn", { count: filteredEntries.length }) }}
        </button>
        <button
          v-if="canEditCorpora && !isReviewMode && pendingDeltaItems.length > 0"
          type="button"
          class="btn-copy-tsv"
          @click="downloadReviewDelta"
          :title="t('explorer.exportDeltaTitle')"
        >
          {{ t("explorer.exportDeltaBtn", { count: pendingDeltaItems.length }) }}
        </button>
        <label
          v-if="canEditCorpora && !isReviewMode"
          class="btn-copy-tsv upload-delta-label"
          :title="t('explorer.importDeltaTitle')"
        >
          {{ t("explorer.importDeltaBtn") }}
          <input
            type="file"
            accept=".json,application/json"
            style="display:none"
            @change="handleDeltaFileUpload"
          />
        </label>
        <button
          class="btn-copy-tsv"
          :disabled="filteredEntries.length === 0"
          @click="downloadFilteredTSV"
          :title="t('explorer.downloadTsvTitle')"
        >
          {{ t("explorer.downloadTsv") }}
        </button>
        <button
          class="btn-copy-tsv"
          :disabled="filteredEntries.length === 0"
          @click="copyAsTSV"
          title="Copy current list as tab-separated values"
        >
          {{ copyStatus ? t("explorer.copiedTsv") : t("explorer.copyTsv") }}
        </button>
      </div>
    </div>

    <div v-if="isReviewMode && canEditCorpora" class="reviewer-banner">
      <div class="reviewer-banner-text">
        <strong>{{ t("explorer.reviewerBadge") }}</strong>
        <span>{{ t("explorer.reviewerText", { count: pendingDeltaItems.length }) }}</span>
      </div>
      <div class="reviewer-banner-actions">
        <button
          v-if="pendingDeltaItems.length > 0"
          type="button"
          class="btn-outline-sm btn-no-mt"
          @click="discardStagedOverrides"
        >
          {{ t("explorer.discardDelta") }}
        </button>
        <button
          type="button"
          class="btn-primary-sm"
          :disabled="pendingDeltaItems.length === 0"
          @click="downloadReviewDelta"
        >
          {{ t("explorer.downloadDeltaBtn", { count: pendingDeltaItems.length }) }}
        </button>
      </div>
    </div>

    <!-- Filter Control Bar -->
    <div class="filter-toolbar">
      <!-- Search Input -->
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="isGreek ? t('explorer.searchPlaceholderGreek') : t('explorer.searchPlaceholderDeva')"
          class="search-input"
          autofocus
        />
        <button
          v-if="searchQuery"
          class="translit-convert-btn"
          @click="toggleSearchTransliteration"
          :title="isGreek ? t('explorer.translitBtnTitleGreek') : t('explorer.translitBtnTitleDeva')"
        >
          {{ isGreek ? "Α ⇄ a" : "अ ⇄ a" }}
        </button>
        <button
          v-if="searchQuery"
          class="clear-search-btn"
          @click="searchQuery = ''"
          :title="t('explorer.clearSearchTitle')"
        >
          ✕
        </button>
      </div>

      <!-- Scope Filter: Selection vs All -->
      <div class="filter-group">
        <label class="filter-label">{{ t("explorer.scopeLabel") }}</label>
        <div class="pill-group">
          <button
            :class="['pill-btn', { active: scopeMode === 'selected' }]"
            @click="scopeMode = 'selected'"
          >
            {{ t("explorer.scopeSelected", { label: activeSelectionLabel }) }}
          </button>
          <button
            :class="['pill-btn', { active: scopeMode === 'all' }]"
            @click="scopeMode = 'all'"
          >
            {{ t("explorer.scopeAll") }}
          </button>
        </div>
      </div>

      <!-- Volume / Lesson Filter when in 'all' or refining -->
      <div class="filter-group" v-if="volumesList.length > 1">
        <label class="filter-label">{{ t("explorer.volumeLabel") }}</label>
        <select v-model="filterVolumeId" class="filter-select">
          <option value="">{{ t("explorer.allVolumes") }}</option>
          <option v-for="vol in volumesList" :key="vol.id" :value="vol.id">
            {{ localizeVolumeTitle(vol, locale) }}
          </option>
        </select>
      </div>

      <div class="filter-group" v-if="availableLessons.length > 0">
        <label class="filter-label">{{ t("explorer.lessonLabel") }}</label>
        <select v-model="filterLessonId" class="filter-select">
          <option value="">{{ t("explorer.allLessons") }}</option>
          <option v-for="les in availableLessons" :key="les.id" :value="les.id">
            {{ formatLessonOption(les) }}
          </option>
        </select>
      </div>

      <!-- Leitner Box Filter -->
      <div class="filter-group">
        <label class="filter-label">{{ t("explorer.boxLabel") }}</label>
        <div class="pill-group">
          <button
            :class="['pill-btn', { active: filterBox === null }]"
            @click="filterBox = null"
          >
            {{ t("common.all") }}
          </button>
          <button
            v-for="b in [1, 2, 3, 4, 5]"
            :key="b"
            :class="['pill-btn', `box-pill-${b}`, { active: filterBox === b }]"
            @click="filterBox = filterBox === b ? null : b"
          >
            Box {{ b }}
          </button>
          <button
            :class="['pill-btn', 'box-pill-due', { active: filterDueOnly }]"
            @click="filterDueOnly = !filterDueOnly"
            :title="t('explorer.dueOnlyTitle')"
          >
            {{ t("explorer.dueOnly") }}
          </button>
        </div>
      </div>

      <!-- Part of Speech Filter -->
      <div class="filter-group">
        <label class="filter-label">{{ t("explorer.posLabel") }}</label>
        <div class="pill-group">
          <button
            :class="['pill-btn', { active: filterPos === '' }]"
            @click="filterPos = ''"
          >
            {{ t("common.all") }}
          </button>
          <button
            :class="['pill-btn', { active: filterPos === 'noun' }]"
            @click="filterPos = filterPos === 'noun' ? '' : 'noun'"
          >
            {{ t("explorer.posNouns") }}
          </button>
          <button
            :class="['pill-btn', { active: filterPos === 'verb' }]"
            @click="filterPos = filterPos === 'verb' ? '' : 'verb'"
          >
            {{ t("explorer.posVerbs") }}
          </button>
          <button
            :class="['pill-btn', { active: filterPos === 'adj' }]"
            @click="filterPos = filterPos === 'adj' ? '' : 'adj'"
          >
            {{ t("explorer.posAdjs") }}
          </button>
          <button
            :class="['pill-btn', { active: filterPos === 'other' }]"
            @click="filterPos = filterPos === 'other' ? '' : 'other'"
          >
            {{ t("explorer.posOther") }}
          </button>
        </div>
      </div>

      <!-- Sort Order -->
      <div class="filter-group">
        <label class="filter-label">{{ t("explorer.sortLabel") }}</label>
        <select v-model="sortOrder" class="filter-select">
          <option value="curriculum">{{ t("explorer.sortCurriculum") }}</option>
          <option value="deva-asc">{{ isGreek ? t("explorer.sortNativeGreek") : t("explorer.sortNativeDeva") }}</option>
          <option value="translit-asc">{{ isGreek ? t("explorer.sortTranslitGreek") : t("explorer.sortTranslitDeva") }}</option>
          <option value="meaning-asc">{{ t("explorer.sortMeaning") }}</option>
          <option value="box-asc">{{ t("explorer.sortBoxAsc") }}</option>
          <option value="box-desc">{{ t("explorer.sortBoxDesc") }}</option>
        </select>
      </div>

      <!-- Interlinear IAST Toggle -->
      <div v-if="langProfile.supportsInterlinearRuby" class="filter-group">
        <label class="filter-label">{{ t("explorer.readingAidLabel") }}</label>
        <button
          type="button"
          :class="['pill-btn', { active: interlinearMode }]"
          :aria-pressed="interlinearMode"
          @click="interlinearMode = !interlinearMode"
          :title="t('explorer.interlinearTitle')"
        >
          {{ t("explorer.interlinearBtn") }}
        </button>
      </div>
    </div>

    <!-- Active Filter Counter & Quick Reset -->
    <div class="results-meta-bar">
      <div class="meta-count">
        {{ t("explorer.foundCount", { filtered: filteredEntries.length, total: allEntries.length }) }}
        <span v-if="activeFilterCount > 0" class="active-filter-badge">
          {{ t("explorer.activeFiltersBadge", { count: activeFilterCount }) }}
        </span>
        <span v-if="canEditCorpora && !isReviewMode && selectedRowIds.length > 0" class="active-filter-badge">
          · {{ t("explorer.selectedCountBadge", { count: selectedRowIds.length }) }}
          <button type="button" class="btn-text-link" @click="selectedRowIds = []">
            ({{ t("explorer.clearSelection") }})
          </button>
        </span>
      </div>

      <div class="meta-actions" v-if="activeFilterCount > 0">
        <button class="btn-text-link" @click="resetFilters">
          {{ t("explorer.resetFilters") }}
        </button>
      </div>
    </div>

    <div v-if="explorerSavedNotice" class="explorer-saved-banner">
      <span>✓ {{ explorerSavedNotice }}</span>
      <button
        type="button"
        class="btn-text-link"
        @click="explorerSavedNotice = ''"
      >
        {{ t("common.dismiss") }}
      </button>
    </div>

    <!-- Table Container -->
    <div class="table-card">
      <div v-if="loading" class="empty-state">
        <div class="loading-spinner"></div>
        <p>{{ t("explorer.loading") }}</p>
      </div>

      <div v-else-if="filteredEntries.length === 0" class="empty-state">
        <span class="empty-icon">🔍</span>
        <h3>{{ t("explorer.emptyTitle") }}</h3>
        <p>{{ t("explorer.emptyBody") }}</p>
        <button class="btn-outline-sm" @click="resetFilters">{{ t("explorer.clearFilters") }}</button>
      </div>

      <div
        v-else
        class="table-responsive"
        tabindex="0"
        role="region"
        :aria-label="t('explorer.title')"
      >
        <table class="scholarly-table">
          <thead>
            <tr>
              <th v-if="canEditCorpora && !isReviewMode" class="col-select">
                <input
                  type="checkbox"
                  :checked="allVisibleSelected"
                  :aria-label="t('explorer.selectAllTitle')"
                  :title="t('explorer.selectAllTitle')"
                  @change="toggleSelectAllVisible"
                />
              </th>
              <th class="col-num">{{ t("explorer.colNum") }}</th>
              <th class="col-native">{{ isGreek ? t("explorer.colNativeGreek") : t("explorer.colNativeDeva") }}</th>
              <th class="col-translit">{{ isGreek ? t("explorer.colTranslitGreek") : t("explorer.colTranslitDeva") }}</th>
              <th class="col-grammar">{{ t("explorer.colGrammar") }}</th>
              <th class="col-meaning">{{ t("explorer.colMeaning") }}</th>
              <th class="col-origin">{{ t("explorer.colOrigin") }}</th>
              <th class="col-box">{{ t("explorer.colBox") }}</th>
              <th class="col-actions"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, idx) in filteredEntries"
              :key="item.entry_id"
              class="table-row"
              :class="{ 'row-active': selectedEntry?.entry_id === item.entry_id }"
              @click="toggleEntryDetail(item)"
            >
              <td v-if="canEditCorpora && !isReviewMode" class="col-select" @click.stop>
                <input
                  type="checkbox"
                  :checked="selectedRowSet.has(item.entry_id)"
                  :aria-label="t('explorer.selectRowAria')"
                  @change="toggleRowSelection(item.entry_id)"
                />
              </td>
              <td class="col-num">{{ idx + 1 }}</td>
              <td :class="['col-native', langProfile.scriptClass]">
                <div class="native-lemma-row">
                  <span class="lemma-highlight">
                    <InterlinearText
                      :text="item.lemma_native"
                      :lang="iastLangMode"
                      :enabled="langProfile.supportsInterlinearRuby && interlinearMode"
                    />
                  </span>
                  <button
                    class="btn-table-speak"
                    @click.stop="speakItem(item)"
                    :title="t('explorer.speakTitle')"
                    :aria-label="t('explorer.speakTitle')"
                  >
                    <svg class="speaker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  </button>
                </div>
              </td>
              <td class="col-translit">
                <span class="translit-text">{{ item.lemma_translit }}</span>
              </td>
              <td class="col-grammar">
                <div class="grammar-badges">
                  <span v-if="item.pos" class="pos-badge">
                    {{ formatPosShort(item.pos) }}
                  </span>
                  <span
                    v-if="item.gender && item.gender !== '-'"
                    :class="['gender-badge', `gender-${item.gender.toLowerCase().replace('/', '-')}`]"
                  >
                    {{ item.gender }}.
                  </span>
                </div>
              </td>
              <td class="col-meaning">
                <div class="meaning-text">
                  {{ formatMeanings(item) }}
                  <span
                    v-if="getMeaningFallbackLang(item)"
                    class="def-lang-fallback"
                  >
                    {{ getMeaningFallbackLang(item) }}
                  </span>
                </div>
                <div
                  v-if="(item.tags && item.tags.length > 0) || item.user_note || item.definitions.some((d) => d.notes)"
                  class="item-tags"
                >
                  <span v-for="tag in (item.tags || []).slice(0, 3)" :key="tag" class="tag-pill">
                    #{{ tag }}
                  </span>
                  <span
                    v-if="item.user_note || item.definitions.some((d) => d.notes)"
                    class="note-pill"
                    :title="formatCombinedNotes(item.definitions, item.user_note)"
                  >
                    {{ t("explorer.notePill") }}
                  </span>
                </div>
              </td>
              <td class="col-origin">
                <span class="origin-label">
                  {{ formatLessonLabel(item) }}
                </span>
              </td>
              <td class="col-box">
                <span :class="['box-badge', `box-${item.box_number}`]" :title="t('explorer.boxTooltip', { box: item.box_number, days: item.interval_days })">
                  Box {{ item.box_number }}
                </span>
                <span v-if="isDue(item)" class="due-dot" :title="t('explorer.dueDotTitle')">●</span>
              </td>
              <td class="col-actions" @click.stop>
                <div class="row-actions-group">
                  <button
                    v-if="canEditCorpora && !isReviewMode"
                    type="button"
                    class="btn-inspect"
                    @click="openCopyToCorpusModal([item])"
                    :title="t('explorer.copySingleIconTitle')"
                    :aria-label="t('explorer.copySingleIconTitle')"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    class="btn-inspect"
                    @click="toggleEntryDetail(item)"
                    :title="t('explorer.inspectTitle')"
                  >
                    {{ selectedEntry?.entry_id === item.entry_id ? '▲' : 'ℹ︎' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Detail Drawer / Modal for selected entry -->
    <div v-if="selectedEntry" class="detail-modal-backdrop" @click="closeEntryDetail">
      <div class="detail-modal-card" @click.stop>
        <div class="modal-header">
          <div class="modal-lemma-block">
            <span :class="['modal-native', langProfile.scriptClass]">
              <InterlinearText
                :text="selectedEntry.lemma_native"
                :lang="iastLangMode"
                :enabled="langProfile.supportsInterlinearRuby && interlinearMode"
              />
            </span>
            <span class="modal-translit">{{ selectedEntry.lemma_translit }}</span>
            <button
              class="btn-modal-speak"
              @click.stop="speakItem(selectedEntry)"
              :title="t('explorer.speakTitle')"
              :aria-label="t('explorer.speakTitle')"
            >
              <svg class="speaker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </button>
          </div>
          <button class="modal-close-btn" @click="closeEntryDetail" :title="t('common.close')">✕</button>
        </div>

        <div class="modal-body">
          <!-- Meta & Meanings -->
          <div class="modal-section">
            <div class="modal-meta-row">
              <span v-if="selectedEntry.pos" class="pos-badge-lg">
                {{ formatPosFull(selectedEntry.pos) }}
              </span>
              <span
                v-if="selectedEntry.gender && selectedEntry.gender !== '-'"
                :class="['gender-badge-lg', `gender-${selectedEntry.gender.toLowerCase().replace('/', '-')}`]"
              >
                {{ formatGenderFull(selectedEntry.gender) }}
              </span>
              <span class="lesson-badge-lg">
                {{ localizeVolumeTitle({ id: selectedEntry.volume_id, title: selectedEntry.volume_title }, locale) }} · {{ getLessonTitle(selectedEntry.lesson_id) }}
              </span>
              <span :class="['box-badge-lg', `box-${selectedEntry.box_number}`]">
                {{ t("explorer.boxTooltip", { box: selectedEntry.box_number, days: selectedEntry.interval_days }) }}
              </span>
            </div>

            <div class="modal-meanings">
              <div class="modal-meanings-head">
                <h4>{{ t("entryEdit.meaningsHeader") }}</h4>
                <span v-if="entryEditSaved" class="note-saved-badge">✓ {{ t("common.saved") }}</span>
                <div class="modal-meanings-btns">
                  <button
                    v-if="canEditCorpora && !isReviewMode && !editingEntry"
                    type="button"
                    class="btn-outline-sm btn-no-mt"
                    @click="openCopyToCorpusModal([selectedEntry])"
                  >
                    📂 {{ t("explorer.copySingleBtn") }}
                  </button>
                  <button
                    v-if="canEditCorpora && !editingEntry"
                    type="button"
                    class="btn-outline-sm btn-no-mt"
                    @click="startEntryEdit"
                  >
                    {{ t("entryEdit.editBtn") }}
                  </button>
                </div>
              </div>

              <template v-if="canEditCorpora && editingEntry">
                <div class="entry-edit-form">
                  <div class="entry-edit-grid">
                    <label class="entry-edit-field">
                      <span>{{ isGreek ? t("entryEdit.nativeGreek") : t("entryEdit.nativeDeva") }}</span>
                      <input
                        v-model="editNativeDraft"
                        type="text"
                        :class="['entry-edit-input', langProfile.scriptClass]"
                      />
                    </label>
                    <label class="entry-edit-field">
                      <span>{{ isGreek ? t("entryEdit.translitGreek") : t("entryEdit.translitDeva") }}</span>
                      <input
                        v-model="editTranslitDraft"
                        type="text"
                        class="entry-edit-input"
                      />
                    </label>
                  </div>

                  <div class="entry-edit-grid">
                    <label class="entry-edit-field">
                      <span>{{ t("entryEdit.posLabel") }}</span>
                      <select v-model="editPosDraft" class="entry-edit-input">
                        <option value="">–</option>
                        <option
                          v-for="opt in POS_OPTIONS"
                          :key="opt.value"
                          :value="opt.value"
                        >
                          {{ opt.label }}
                        </option>
                        <option
                          v-if="editPosDraft && !POS_OPTION_VALUES.has(editPosDraft)"
                          :value="editPosDraft"
                        >
                          {{ editPosDraft }}
                        </option>
                      </select>
                    </label>
                    <label class="entry-edit-field">
                      <span>{{ t("entryEdit.genderLabel") }}</span>
                      <select v-model="editGenderDraft" class="entry-edit-input">
                        <option value="">–</option>
                        <option
                          v-for="gOpt in genderSelectOptions"
                          :key="gOpt.value"
                          :value="gOpt.value"
                        >
                          {{ gOpt.label }}
                        </option>
                        <option
                          v-if="editGenderDraft && !genderSelectOptions.some((o) => o.value === editGenderDraft)"
                          :value="editGenderDraft"
                        >
                          {{ editGenderDraft }}
                        </option>
                      </select>
                    </label>
                  </div>

                  <div
                    v-for="(defDraft, dIdx) in editDefinitionsDraft"
                    :key="dIdx"
                    class="entry-edit-grid"
                  >
                    <label class="entry-edit-field">
                      <span>{{ editDefinitionsDraft.length > 1 ? t("entryEdit.meaningIdxLabel", { idx: dIdx + 1 }) : t("entryEdit.meaningLabel") }}</span>
                      <input
                        v-model="defDraft.meaning"
                        type="text"
                        class="entry-edit-input"
                      />
                    </label>
                    <label class="entry-edit-field">
                      <span>{{ t("entryEdit.notesLabel") }}</span>
                      <input
                        v-model="defDraft.notes"
                        type="text"
                        class="entry-edit-input"
                        :placeholder="t('entryEdit.notesPlaceholder')"
                      />
                    </label>
                  </div>

                  <label class="entry-edit-field">
                    <span>{{ t("entryEdit.tagsLabel") }}</span>
                    <input
                      v-model="editTagsDraft"
                      type="text"
                      class="entry-edit-input"
                      :placeholder="t('entryEdit.tagsPlaceholder')"
                    />
                  </label>

                  <label class="entry-edit-field">
                    <span>{{ t("entryEdit.reviewerCommentLabel") }}</span>
                    <input
                      v-model="editReviewerCommentDraft"
                      type="text"
                      class="entry-edit-input"
                      :placeholder="t('entryEdit.reviewerCommentPlaceholder')"
                    />
                  </label>

                  <div class="entry-edit-actions">
                    <button
                      type="button"
                      class="btn-outline-sm btn-no-mt"
                      @click="editingEntry = false"
                    >
                      {{ t("common.cancel") }}
                    </button>
                    <button
                      type="button"
                      class="btn-primary-sm"
                      :disabled="!canSaveEntryEdit || savingEntryEdit"
                      @click="saveEntryEdit"
                    >
                      {{ savingEntryEdit ? t("common.saving") : t("entryEdit.saveChanges") }}
                    </button>
                  </div>
                </div>
              </template>

              <template v-else>
                <ul class="meanings-list">
                  <li v-for="(def, dIdx) in getLocalizedDefinitions(selectedEntry.definitions, locale)" :key="dIdx">
                    <strong>{{ def.meaning }}</strong>
                    <span
                      v-if="def.lang && def.lang.toLowerCase() !== locale"
                      class="def-lang-fallback"
                    >
                      {{ def.lang.toUpperCase() }}
                    </span>
                    <span v-if="def.notes" class="def-notes">({{ def.notes }})</span>
                  </li>
                </ul>

                <div v-if="selectedEntry.tags && selectedEntry.tags.length > 0" class="modal-tags">
                  <span v-for="tag in selectedEntry.tags" :key="tag" class="tag-pill-lg">
                    #{{ tag }}
                  </span>
                </div>

                <p v-if="!canEditCorpora" class="entry-readonly-note">
                  {{ t("entryEdit.readonlyHint") }}
                </p>
              </template>
            </div>

            <div class="modal-user-note">
              <div class="modal-note-head">
                <h4>{{ t("entryEdit.personalNoteHeader") }}</h4>
                <span v-if="explorerNoteSaved" class="note-saved-badge">✓ {{ t("common.saved") }}</span>
              </div>
              <textarea
                v-model="explorerNoteDraft"
                rows="2"
                :placeholder="t('entryEdit.personalNotePlaceholder')"
                class="explorer-note-textarea"
              ></textarea>
              <div class="modal-note-actions">
                <button type="button" class="btn-outline-sm" @click="saveExplorerNote">
                  {{ t("entryEdit.saveNote") }}
                </button>
              </div>
            </div>
          </div>

          <!-- Hindi Morphology Paradigm if applicable -->
          <div v-if="isHindi && nounDeclension" class="modal-section morphology-section">
            <div class="morphology-header">
              <h4>{{ t("entryEdit.declensionTitle", { type: nounDeclension.declensionType }) }}</h4>
              <p class="paradigm-rule-note">{{ nounDeclension.ruleExplanation }}</p>
            </div>
            <div class="table-responsive">
              <table class="paradigm-table">
                <thead>
                  <tr>
                    <th>{{ t("trainer.kasus") }}</th>
                    <th>{{ t("trainer.singular") }}</th>
                    <th>{{ t("trainer.plural") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in nounDeclension.rows" :key="row.kasus">
                    <td>
                      <strong>{{ row.kasus }}</strong>
                      <span v-if="row.kasusHelp" class="kasus-sub"> ({{ row.kasusHelp }})</span>
                    </td>
                    <td class="script-deva">
                      <InterlinearText
                        :text="row.sgNative"
                        :lang="iastLangMode"
                        :enabled="interlinearMode"
                      />
                      <span v-if="!interlinearMode" class="translit-inline">({{ row.sgTranslit }})</span>
                    </td>
                    <td class="script-deva">
                      <InterlinearText
                        :text="row.plNative"
                        :lang="iastLangMode"
                        :enabled="interlinearMode"
                      />
                      <span v-if="!interlinearMode" class="translit-inline">({{ row.plTranslit }})</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="nounDeclension.postpositionNote" class="paradigm-rule-note">
              {{ t("entryEdit.notePrefix", { note: nounDeclension.postpositionNote }) }}
            </p>
          </div>

          <!-- Verb Paradigm -->
          <div v-if="isHindi && verbParadigm" class="modal-section morphology-section">
            <h4>{{ t("entryEdit.verbTitle") }}</h4>
            <div class="verb-stems-grid">
              <div class="stem-card">
                <span class="stem-label">{{ t("entryEdit.rootLabel") }}</span>
                <span class="script-deva stem-val">
                  <InterlinearText :text="verbParadigm.rootNative" :lang="iastLangMode" :enabled="interlinearMode" />
                </span>
                <span v-if="!interlinearMode" class="translit-inline">({{ verbParadigm.rootTranslit }})</span>
              </div>
              <div class="stem-card">
                <span class="stem-label">{{ t("entryEdit.habitLabel") }}</span>
                <span class="script-deva stem-val">
                  <InterlinearText :text="verbParadigm.habitNative" :lang="iastLangMode" :enabled="interlinearMode" />
                </span>
                <span v-if="!interlinearMode" class="translit-inline">({{ verbParadigm.habitTranslit }})</span>
              </div>
              <div class="stem-card">
                <span class="stem-label">{{ t("entryEdit.perfLabel") }}</span>
                <span class="script-deva stem-val">
                  <InterlinearText :text="verbParadigm.perfNative" :lang="iastLangMode" :enabled="interlinearMode" />
                </span>
                <span v-if="!interlinearMode" class="translit-inline">({{ verbParadigm.perfTranslit }})</span>
              </div>
              <div class="stem-card">
                <span class="stem-label">{{ t("entryEdit.futLabel") }}</span>
                <span class="script-deva stem-val">
                  <InterlinearText :text="verbParadigm.futNative" :lang="iastLangMode" :enabled="interlinearMode" />
                </span>
                <span v-if="!interlinearMode" class="translit-inline">({{ verbParadigm.futTranslit }})</span>
              </div>
              <div class="stem-card">
                <span class="stem-label">{{ t("entryEdit.impLabel") }}</span>
                <span class="script-deva stem-val">
                  <InterlinearText :text="verbParadigm.impNative" :lang="iastLangMode" :enabled="interlinearMode" />
                </span>
                <span v-if="!interlinearMode" class="translit-inline">({{ verbParadigm.impTranslit }})</span>
              </div>
            </div>
            <div class="ergative-notice">
              <span class="ne-badge">{{ verbParadigm.neBadge }}</span>
              {{ verbParadigm.neExplanation }}
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn-primary" @click="practiceSingleEntry(selectedEntry)">
            {{ t("entryEdit.practiceSingle") }}
          </button>
          <button class="btn-outline" @click="closeEntryDetail">
            {{ t("common.close") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Online Dictionary Audit Popup Modal -->
    <div v-if="showAuditModal" class="detail-modal-backdrop" @click.self="closeAuditModal">
      <div class="detail-modal-box audit-modal">
        <div class="modal-header">
          <div class="modal-title-group">
            <h3>{{ t("audit.modalTitle", { source: langProfile.auditLabel }) }}</h3>
            <span class="modal-translit">
              {{
                auditRunning
                  ? t("audit.progressSub", { done: auditDone, total: auditTotal })
                  : t("audit.doneSub", { total: auditTotal })
              }}
            </span>
          </div>
          <button class="modal-close-btn" @click="closeAuditModal">✕</button>
        </div>

        <div class="modal-body">
          <div v-if="auditRunning" class="audit-progress-box">
            <div class="audit-progress-bar">
              <div
                class="audit-progress-fill"
                :style="{ width: auditTotal ? `${Math.round((auditDone / auditTotal) * 100)}%` : '0%' }"
              ></div>
            </div>
            <p class="audit-progress-text">
              {{ t("audit.progressText", { done: auditDone, total: auditTotal }) }}
            </p>
          </div>

          <div v-else>
            <div class="audit-summary-row">
              <span class="audit-stat">{{ t("audit.statChecked") }} <strong>{{ auditTotal }}</strong></span>
              <span class="audit-stat">{{ t("audit.statFindings") }} <strong>{{ auditFindings.length }}</strong></span>
              <span class="audit-stat">{{ t("audit.statFixable") }} <strong>{{ fixableFindingsCount }}</strong></span>
            </div>

            <div v-if="auditApplyNotice" class="audit-notice">
              ✓ {{ auditApplyNotice }}
            </div>

            <div v-if="auditFindings.length === 0" class="audit-clean">
              {{ t("audit.allClean", { total: auditTotal }) }}
            </div>

            <div v-else class="audit-list">
              <div
                v-for="(item, idx) in auditFindings"
                :key="`${item.entryId}-${item.issueType}-${idx}`"
                class="audit-item"
              >
                <label class="audit-item-check">
                  <input
                    v-if="hasSuggestion(item)"
                    type="checkbox"
                    :value="findingKey(item)"
                    v-model="selectedFindingKeys"
                  />
                  <span v-else class="audit-warn-dot" :title="t('audit.manualCheckTitle')">⚠</span>
                </label>
                <div class="audit-item-body">
                  <div class="audit-item-head">
                    <strong :class="langProfile.scriptClass">{{ item.lemmaNative }}</strong>
                    <span v-if="item.lemmaTranslit" class="audit-translit">({{ item.lemmaTranslit }})</span>
                    <a
                      :href="item.lookupUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="audit-ext-link"
                    >
                      {{ item.lookupLabel }}
                    </a>
                  </div>
                  <div class="audit-item-msg">{{ item.message }}</div>
                  <div v-if="hasSuggestion(item)" class="audit-diff">
                    {{ t("audit.suggestionPrefix") }}
                    <span v-if="item.suggestedTranslit">
                      {{ t("audit.diffTranslit") }} <code>{{ item.lemmaTranslit || "–" }}</code> -> <code>{{ item.suggestedTranslit }}</code>
                    </span>
                    <span v-if="item.suggestedPos">
                      {{ t("audit.diffPos") }} <code>{{ item.currentPos || "–" }}</code> -> <code>{{ item.suggestedPos }}</code>
                    </span>
                    <span v-if="item.suggestedGender">
                      {{ t("audit.diffGender") }} <code>{{ item.currentGender || "–" }}</code> -> <code>{{ item.suggestedGender }}</code>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p v-if="!canEditCorpora && fixableFindingsCount > 0" class="audit-readonly-hint">
              {{ t("audit.readonlyNote") }}
            </p>
          </div>
        </div>

        <div class="modal-footer">
          <template v-if="auditRunning">
            <button class="btn-outline" @click="cancelOnlineAudit">
              {{ t("common.cancel") }}
            </button>
          </template>
          <template v-else>
            <button
              v-if="fixableFindingsCount > 0"
              class="btn-outline"
              @click="toggleAllFixable"
            >
              {{ selectedFindingKeys.length === fixableFindingsCount ? t("audit.deselectAll") : t("audit.selectAllFixable") }}
            </button>
            <button
              v-if="canEditCorpora && fixableFindingsCount > 0"
              class="btn-primary"
              :disabled="selectedFindingKeys.length === 0 || auditApplying"
              @click="applySelectedFixes"
            >
              {{ auditApplying ? t("common.saving") : t("audit.applySelected", { count: selectedFindingKeys.length }) }}
            </button>
            <button class="btn-outline" @click="closeAuditModal">
              {{ t("common.close") }}
            </button>
          </template>
        </div>
      </div>
    </div>

    <!-- Review Delta Import & Selective Apply Modal -->
    <div v-if="showDeltaModal" class="detail-modal-backdrop" @click.self="showDeltaModal = false">
      <div class="detail-modal-box audit-modal">
        <div class="modal-header">
          <div class="modal-title-group">
            <h3>{{ t("delta.modalTitle", { title: deltaModalTitle || corpusTitle }) }}</h3>
            <span class="modal-translit">
              {{ t("delta.subtitle", { total: incomingDeltaItems.length, applicable: applicableDeltaCount }) }}
            </span>
          </div>
          <button class="modal-close-btn" @click="showDeltaModal = false">✕</button>
        </div>

        <div class="modal-body">
          <div v-if="deltaModalError" class="audit-notice">
            ⚠ {{ deltaModalError }}
          </div>
          <div v-if="deltaApplyNotice" class="audit-notice">
            ✓ {{ deltaApplyNotice }}
          </div>

          <div v-if="!deltaModalError && incomingDeltaItems.length === 0" class="audit-clean">
            {{ t("delta.empty") }}
          </div>

          <div v-else-if="incomingDeltaItems.length > 0" class="audit-list">
            <div
              v-for="row in incomingDeltaItems"
              :key="row.id"
              class="audit-item"
            >
              <label class="audit-item-check">
                <input
                  type="checkbox"
                  :value="row.id"
                  v-model="selectedDeltaIds"
                  :disabled="!row.applicable"
                />
              </label>
              <div class="audit-item-body">
                <div class="audit-item-head">
                  <strong :class="langProfile.scriptClass">{{ row.after.lemma_native }}</strong>
                  <span v-if="row.after.lemma_translit" class="audit-translit">({{ row.after.lemma_translit }})</span>
                  <span class="audit-translit">ID: {{ row.id }}</span>
                </div>
                <div v-if="!row.applicable" class="audit-item-msg">
                  {{ t("delta.alreadyIdentical") }}
                </div>
                <div v-for="(diff, dIdx) in row.diffs" :key="dIdx" class="audit-diff">
                  {{ diff }}
                </div>
                <div v-if="row.reviewer_comment" class="audit-item-msg">
                  {{ t("delta.reviewerComment", { comment: row.reviewer_comment }) }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button
            v-if="applicableDeltaCount > 0"
            type="button"
            class="btn-outline"
            @click="toggleAllApplicableDeltas"
          >
            {{ selectedDeltaIds.length === applicableDeltaCount ? t("audit.deselectAll") : t("delta.selectAll") }}
          </button>
          <button
            v-if="applicableDeltaCount > 0"
            type="button"
            class="btn-primary"
            :disabled="selectedDeltaIds.length === 0 || deltaApplying"
            @click="applySelectedDeltas"
          >
            {{ deltaApplying ? t("common.saving") : t("audit.applySelected", { count: selectedDeltaIds.length }) }}
          </button>
          <button type="button" class="btn-outline" @click="showDeltaModal = false">
            {{ t("common.close") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Add New Word Modal (IAST + McGregor Online) -->
    <div v-if="showAddModal" class="detail-modal-backdrop" @click.self="showAddModal = false">
      <div class="detail-modal-card audit-modal add-entry-modal">
        <div class="modal-header">
          <div class="modal-title-group">
            <h3>{{ t("addWord.title", { title: corpusTitle }) }}</h3>
            <span class="modal-translit">
              {{
                isHindi
                  ? t("addWord.subHindi")
                  : isGreek
                    ? t("addWord.subGreek")
                    : t("addWord.subDefault")
              }}
            </span>
          </div>
          <button class="modal-close-btn" @click="showAddModal = false">✕</button>
        </div>

        <div class="modal-body">
          <div v-if="addFormNotice" class="audit-notice">
            ✓ {{ addFormNotice }}
          </div>
          <div v-if="addFormError" class="add-error-banner">
            ⚠ {{ addFormError }}
          </div>

          <div class="entry-edit-form add-entry-form">
            <div class="add-lookup-row">
              <label class="entry-edit-field add-lookup-field">
                <span>
                  {{
                    isGreek
                      ? t("addWord.translitLabelGreek")
                      : t("addWord.translitLabelDeva")
                  }}
                </span>
                <input
                  ref="addTranslitInputRef"
                  v-model="addFormTranslit"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="isGreek ? t('addWord.translitPlaceholderGreek') : t('addWord.translitPlaceholderDeva')"
                  @input="onAddTranslitInput"
                  @keydown.enter.prevent="isHindi ? runMcGregorLookup() : undefined"
                />
              </label>
              <button
                v-if="isHindi"
                type="button"
                class="btn-outline add-lookup-btn"
                :disabled="mcgregorLoading || (!addFormTranslit.trim() && !addFormNative.trim())"
                @click="runMcGregorLookup"
              >
                {{ mcgregorLoading ? t("addWord.mcgregorLoading") : t("addWord.mcgregorQuery") }}
              </button>
              <a
                v-if="isHindi && addGlosbeUrl"
                :href="addGlosbeUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-outline add-lookup-btn"
                :title="t('addWord.glosbeTitle')"
              >
                {{ t("addWord.glosbeBtn") }}
              </a>
              <button
                v-if="isGreek && addFormNative.trim()"
                type="button"
                class="btn-outline add-lookup-btn"
                @click="fillGreekLatinTranslit"
                :title="t('addWord.greekToLatinTitle')"
              >
                {{ t("addWord.greekToLatinBtn") }}
              </button>
              <a
                v-if="isGreek && addGreekLogeionUrl"
                :href="addGreekLogeionUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-outline add-lookup-btn"
                :title="t('addWord.logeionTitle')"
              >
                {{ t("addWord.logeionBtn") }}
              </a>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ isGreek ? t("addWord.nativeLabelGreek") : t("addWord.nativeLabelDeva") }}</span>
                <input
                  v-model="addFormNative"
                  type="text"
                  :class="['entry-edit-input', langProfile.scriptClass]"
                  :placeholder="isGreek ? t('addWord.nativePlaceholderGreek') : t('addWord.nativePlaceholderDeva')"
                  @input="onAddNativeInput"
                />
              </label>
              <label class="entry-edit-field">
                <span>{{ t("addWord.meaningLabel") }}</span>
                <input
                  v-model="addFormMeaningDe"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="t('addWord.meaningPlaceholder')"
                />
              </label>
            </div>

            <!-- McGregor Lookup Result Box -->
            <div v-if="isHindi && (mcgregorResult || mcgregorLoading)" class="mcgregor-box">
              <div class="mcgregor-box-head">
                <strong>McGregor (Oxford Hindi-English, DSAL)</strong>
                <a
                  v-if="mcgregorResult?.sourceUrl"
                  :href="mcgregorResult.sourceUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="audit-ext-link"
                >
                  {{ t("addWord.mcgregorOpen") }}
                </a>
              </div>
              <div
                v-if="!mcgregorLoading && mcgregorResult?.germanSuggestion"
                class="mcgregor-de-row"
              >
                <span class="mcgregor-de-label">{{ t("addWord.mcgregorDeLabel") }}</span>
                <button
                  type="button"
                  class="mcgregor-de-chip"
                  @click="applyGermanSuggestion(mcgregorResult.germanSuggestion)"
                  :title="t('addWord.mcgregorDeTitle')"
                >
                  + {{ mcgregorResult.germanSuggestion }}
                </button>
              </div>
              <div v-if="mcgregorLoading" class="mcgregor-muted">
                {{ t("addWord.mcgregorLoadingText") }}
              </div>
              <div v-else-if="mcgregorResult?.error" class="mcgregor-muted">
                {{ mcgregorResult.error }} {{ t("addWord.mcgregorErrorHint") }}
              </div>
              <div v-else-if="mcgregorResult && mcgregorResult.entries.length === 0" class="mcgregor-muted">
                {{ t("addWord.mcgregorNotFound", { query: mcgregorResult.queryDeva }) }}
              </div>
              <div v-else-if="mcgregorResult" class="mcgregor-results">
                <button
                  v-for="(entry, idx) in mcgregorResult.entries"
                  :key="idx"
                  type="button"
                  class="mcgregor-hit"
                  @click="applyMcGregorEntry(entry)"
                  :title="t('addWord.mcgregorApplyTitle')"
                >
                  <div class="mcgregor-hit-head">
                    <strong class="deva-text">{{ entry.headwordDeva }}</strong>
                    <span v-if="entry.headwordTranslit" class="audit-translit">{{ entry.headwordTranslit }}</span>
                    <span v-if="entry.etymology" class="mcgregor-etym">[{{ entry.etymology }}]</span>
                    <span v-if="entry.pos || entry.gender" class="mcgregor-gram">
                      {{ [entry.pos, entry.gender].filter(Boolean).join(" · ") }}
                    </span>
                  </div>
                  <div class="mcgregor-hit-def">
                    {{ entry.englishSummary || t("addWord.mcgregorOpenLinkFallback") }}
                  </div>
                </button>
              </div>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ t("entryEdit.posLabel") }}</span>
                <select v-model="addFormPos" class="entry-edit-input">
                  <option value="">–</option>
                  <option
                    v-for="opt in POS_OPTIONS"
                    :key="opt.value"
                    :value="opt.value"
                  >
                    {{ opt.label }}
                  </option>
                </select>
              </label>
              <label class="entry-edit-field">
                <span>{{ t("entryEdit.genderLabel") }}{{ addFormPos === "noun" && isHindi ? " *" : "" }}</span>
                <select v-model="addFormGender" class="entry-edit-input">
                  <option value="">–</option>
                  <option
                    v-for="gOpt in genderSelectOptions"
                    :key="gOpt.value"
                    :value="gOpt.value"
                  >
                    {{ gOpt.label }}
                  </option>
                </select>
              </label>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ t("addWord.volumeLabel") }}</span>
                <select v-model="addFormVolumeId" class="entry-edit-input">
                  <option
                    v-for="vol in volumesList"
                    :key="vol.id"
                    :value="vol.id"
                  >
                    {{ localizeVolumeTitle(vol, locale) }} ({{ vol.id }})
                  </option>
                </select>
              </label>
              <label class="entry-edit-field">
                <span>{{ t("addWord.lessonLabel") }}</span>
                <input
                  v-model.number="addFormLessonNumber"
                  type="number"
                  min="1"
                  step="1"
                  class="entry-edit-input"
                />
              </label>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ t("entryEdit.notesLabel") }}</span>
                <input
                  v-model="addFormNotes"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="t('addWord.notesPlaceholder')"
                />
              </label>
              <label class="entry-edit-field">
                <span>{{ t("addWord.tagsLabel") }}</span>
                <input
                  v-model="addFormTags"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="t('addWord.tagsPlaceholder')"
                />
              </label>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button
            type="button"
            class="btn-outline"
            :disabled="savingNewEntry"
            @click="saveNewEntry(true)"
          >
            {{ savingNewEntry ? t("common.saving") : t("addWord.saveAndAnother") }}
          </button>
          <button
            type="button"
            class="btn-primary"
            :disabled="savingNewEntry"
            @click="saveNewEntry(false)"
          >
            {{ savingNewEntry ? t("common.saving") : t("addWord.saveAndClose") }}
          </button>
          <button type="button" class="btn-outline" @click="showAddModal = false">
            {{ t("common.cancel") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Copy to Custom Corpus Modal -->
    <div v-if="showCopyModal" class="detail-modal-backdrop" @click="showCopyModal = false">
      <div class="detail-modal-card copy-corpus-modal" @click.stop>
        <div class="modal-header">
          <h3>{{ t("copyModal.title") }}</h3>
          <button type="button" class="modal-close-btn" @click="showCopyModal = false" :title="t('common.close')">✕</button>
        </div>

        <div class="modal-body">
          <p class="copy-modal-summary">
            {{ t("copyModal.summary", { count: copySourceItems.length, source: corpusTitle }) }}
          </p>

          <div v-if="copyModalError" class="add-error-banner">
            ⚠ {{ copyModalError }}
          </div>

          <div class="entry-edit-form add-entry-form">
            <div class="entry-edit-field">
              <span>{{ t("copyModal.targetCorpusLabel", { lang: langProfile.label }) }}</span>
              <div class="copy-target-row">
                <select
                  v-if="sameLangCustomCorpora.length > 0"
                  v-model="copyTargetCorpusId"
                  class="entry-edit-input"
                >
                  <option
                    v-for="corp in sameLangCustomCorpora"
                    :key="corp.id"
                    :value="corp.id"
                  >
                    {{ corp.title }}
                  </option>
                </select>
                <button
                  type="button"
                  class="btn-outline-sm btn-no-mt"
                  @click="showInlineNewCorpus = !showInlineNewCorpus"
                >
                  {{ t("copyModal.createCorpusToggle") }}
                </button>
              </div>
              <p v-if="sameLangCustomCorpora.length === 0 && !showInlineNewCorpus" class="mcgregor-muted">
                {{ t("copyModal.noCustomCorpusHint") }}
              </p>
            </div>

            <div v-if="showInlineNewCorpus" class="copy-inline-create">
              <input
                v-model="copyNewCorpusTitle"
                type="text"
                class="entry-edit-input"
                :placeholder="t('copyModal.newCorpusTitlePlaceholder')"
                @keyup.enter="createInlineCorpus"
              />
              <button
                type="button"
                class="btn-primary-sm"
                :disabled="creatingInlineCorpus || !copyNewCorpusTitle.trim()"
                @click="createInlineCorpus"
              >
                {{ t("copyModal.createCorpusConfirm") }}
              </button>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ t("copyModal.volumeLabel") }}</span>
                <input
                  v-model="copyVolumeId"
                  type="text"
                  list="copy-target-volume-list"
                  class="entry-edit-input"
                />
                <datalist id="copy-target-volume-list">
                  <option
                    v-for="v in copyTargetVolumes"
                    :key="v.id"
                    :value="v.id"
                  >
                    {{ localizeVolumeTitle(v, locale) }}
                  </option>
                </datalist>
              </label>
              <label class="entry-edit-field">
                <span>{{ t("copyModal.lessonLabel") }}</span>
                <input
                  v-model.number="copyLessonNumber"
                  type="number"
                  min="1"
                  step="1"
                  class="entry-edit-input"
                />
              </label>
            </div>

            <div class="entry-edit-grid">
              <label class="entry-edit-field">
                <span>{{ t("copyModal.tagsLabel") }}</span>
                <input
                  v-model="copyExtraTags"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="t('copyModal.tagsPlaceholder')"
                />
              </label>
              <label class="entry-edit-field">
                <span>{{ t("copyModal.notesLabel") }}</span>
                <input
                  v-model="copyExtraNotes"
                  type="text"
                  class="entry-edit-input"
                  :placeholder="t('copyModal.notesPlaceholder')"
                />
              </label>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button
            type="button"
            class="btn-primary"
            :disabled="copyingEntries || !copyTargetCorpusId"
            @click="submitCopyToCorpus"
          >
            {{ copyingEntries ? t("copyModal.saving") : t("copyModal.submitBtn", { count: copySourceItems.length }) }}
          </button>
          <button type="button" class="btn-outline" @click="showCopyModal = false">
            {{ t("common.cancel") }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { getLanguageProfile } from "../config/languages";
import {
  getLocalizedDefinitions,
  localizeLessonTitle,
  localizeVolumeTitle,
  useI18n,
} from "../i18n";
import { buildAncientGreekLinks } from "../providers/greekDictionary";
import {
  type McGregorEntry,
  type McGregorLookupResult,
  buildGlosbeHindiDeUrl,
  lookupMcGregor,
} from "../providers/hindiDictionary";
import { type AuditFinding, auditEntriesOnline } from "../services/corpusAudit";
import {
  betaCodeToGreek,
  containsGreek,
  greekToBetaCode,
  greekToLatinTranslit,
} from "../services/greekTransliteration";
import {
  type HindiNounDeclension,
  type HindiVerbParadigm,
  getHindiNounDeclension,
  getHindiVerbParadigm,
} from "../services/hindiMorphology";
import { speechService } from "../services/speech";
import {
  type EntryPatch,
  type EntrySnapshot,
  type ReviewDeltaDocument,
  type ReviewDeltaItem,
  TSV_EXPORT_HEADER,
  downloadBlob,
  downloadTSV,
  formatCombinedNotes,
  formatStandardTsvRow,
  formatTsvCell,
  isCanonicalCorpus,
  sanitizeTsvField,
  snapshotsEqual,
  storage,
  toEntrySnapshot,
} from "../services/storage";
import {
  hkToDevanagariSync,
  hkToIast,
  iastToDevanagariSync,
  isHarvardKyotoInput,
  normalizeHindiDevanagariFromRoman,
  toggleTransliteration,
} from "../services/transliteration";
import type {
  CorpusMeta,
  LessonData,
  StudyCardItem,
  VolumeData,
} from "../types";
import InterlinearText from "./InterlinearText.vue";

const { locale, t } = useI18n();

const props = defineProps<{
  corpusId: string;
  corpusTitle: string;
  langCode: string;
  canEditCorpora?: boolean;
  isReviewMode?: boolean;
  availableCorpora?: CorpusMeta[];
  volumesList: VolumeData[];
  lessonsList: LessonData[];
  selectedVolumeIds: string[];
  selectedLessonIds: string[];
}>();

const langProfile = computed(() =>
  getLanguageProfile(props.langCode, locale.value),
);
const isHindi = computed(() => props.langCode === "hi");
const isGreek = computed(() => props.langCode === "grc");
const genderSelectOptions = computed(() => {
  const base = [
    { value: "m", label: t("gender.m") },
    { value: "f", label: t("gender.f") },
    { value: "n", label: t("gender.n") },
  ];
  const allowed = base.filter((opt) =>
    langProfile.value.genders.includes(opt.value as "m" | "f" | "n"),
  );
  if (isHindi.value) {
    allowed.push({ value: "m/f", label: t("gender.mf") });
  }
  return allowed;
});

const emit = defineEmits<{
  (e: "practice-selection", items: StudyCardItem[]): void;
  (e: "switch-tab", tab: string): void;
  (e: "entries-updated"): void;
  (e: "corpora-updated"): void;
  (e: "open-install-info"): void;
}>();

const POS_OPTION_VALUES = new Set<string>([
  "noun",
  "verb",
  "adj",
  "adv",
  "pron",
  "num",
  "prep",
  "postp",
  "conj",
  "part",
  "interj",
  "ind",
]);

const POS_OPTIONS = computed(() => [
  { value: "noun", label: `noun (${t("pos.noun")})` },
  { value: "verb", label: `verb (${t("pos.verb")})` },
  { value: "adj", label: `adj (${t("pos.adj")})` },
  { value: "adv", label: `adv (${t("pos.adv")})` },
  { value: "pron", label: `pron (${t("pos.pron")})` },
  { value: "num", label: `num (${t("pos.num")})` },
  { value: "prep", label: `prep (${t("pos.prep")})` },
  { value: "postp", label: `postp (${t("pos.postp")})` },
  { value: "conj", label: `conj (${t("pos.conj")})` },
  { value: "part", label: `part (${t("pos.part")})` },
  { value: "interj", label: `interj (${t("pos.interj")})` },
  { value: "ind", label: `ind (${t("pos.ind")})` },
]);

// State
const showAddModal = ref(false);
const addTranslitInputRef = ref<HTMLInputElement | null>(null);
const addFormTranslit = ref("");
const addFormNative = ref("");
const addNativeManuallyEdited = ref(false);
const addFormMeaningDe = ref("");
const addFormPos = ref("");
const addFormGender = ref("");
const addFormVolumeId = ref("");
const addFormLessonNumber = ref(1);
const addFormNotes = ref("");
const addFormTags = ref("");
const addFormError = ref("");
const addFormNotice = ref("");
const explorerSavedNotice = ref("");
let explorerSavedTimer: ReturnType<typeof setTimeout> | null = null;
const savingNewEntry = ref(false);
const mcgregorLoading = ref(false);
const mcgregorResult = ref<McGregorLookupResult | null>(null);
let mcgregorLookupSeq = 0;

const loading = ref(false);
const allEntries = ref<StudyCardItem[]>([]);
const selectedEntry = ref<StudyCardItem | null>(null);
const editingEntry = ref(false);
const savingEntryEdit = ref(false);
const entryEditSaved = ref(false);
let entryEditSavedTimer: ReturnType<typeof setTimeout> | null = null;
const editNativeDraft = ref("");
const editTranslitDraft = ref("");
const editPosDraft = ref("");
const editGenderDraft = ref("");
const editDefinitionsDraft = ref<
  Array<{ lang: string; meaning: string; notes: string }>
>([]);
const editTagsDraft = ref("");
const editReviewerCommentDraft = ref("");
const pendingDeltaItems = ref<ReviewDeltaItem[]>([]);
const showDeltaModal = ref(false);
const deltaModalTitle = ref("");
const deltaModalError = ref("");
const deltaApplyNotice = ref("");
const deltaApplying = ref(false);
const incomingDeltaItems = ref<
  Array<ReviewDeltaItem & { diffs: string[]; applicable: boolean }>
>([]);
const selectedDeltaIds = ref<string[]>([]);
const explorerNoteDraft = ref("");
const explorerNoteSaved = ref(false);
let explorerNoteSavedTimer: ReturnType<typeof setTimeout> | null = null;

// Filters
const searchQuery = ref("");
const debouncedSearchQuery = ref("");
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchQuery, (val) => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  if (!val.trim()) {
    debouncedSearchQuery.value = "";
    return;
  }
  searchDebounceTimer = setTimeout(() => {
    debouncedSearchQuery.value = val;
  }, 150);
});
const sortCollator = new Intl.Collator(undefined, { sensitivity: "base" });
const scopeMode = ref<"selected" | "all">("selected");
const filterVolumeId = ref("");
const filterLessonId = ref("");
const filterBox = ref<number | null>(null);
const filterDueOnly = ref(false);
const filterPos = ref("");
const sortOrder = ref<
  | "curriculum"
  | "deva-asc"
  | "translit-asc"
  | "meaning-asc"
  | "box-asc"
  | "box-desc"
>("curriculum");

const copyStatus = ref(false);

const INTERLINEAR_STORAGE_KEY = "alexis.explorer.interlinearIast";
function loadInterlinearPref(): boolean {
  try {
    return localStorage.getItem(INTERLINEAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}
const interlinearMode = ref(loadInterlinearPref());
watch(interlinearMode, (val) => {
  try {
    localStorage.setItem(INTERLINEAR_STORAGE_KEY, val ? "1" : "0");
  } catch {
    // ignore storage quota / privacy mode errors
  }
});
const iastLangMode = computed<"hi" | "sa">(() =>
  props.langCode === "hi" ? "hi" : "sa",
);

// Active selection label
const activeSelectionLabel = computed(() => {
  if (props.selectedLessonIds.length > 0) {
    return t("common.lessonsCount", { count: props.selectedLessonIds.length });
  }
  if (props.selectedVolumeIds.length === 0) {
    return t("explorer.selectionNone");
  }
  if (props.selectedVolumeIds.length === props.volumesList.length) {
    return t("explorer.selectionAllVolumes");
  }
  return t("explorer.selectionVolumesCount", {
    count: props.selectedVolumeIds.length,
  });
});

// Available lessons based on filterVolumeId or active scope
const availableLessons = computed(() => {
  let list = props.lessonsList.filter((l) => (l.entry_count ?? 0) > 0);
  if (filterVolumeId.value) {
    list = list.filter((l) => l.volume_id === filterVolumeId.value);
  } else if (
    scopeMode.value === "selected" &&
    props.selectedVolumeIds.length > 0
  ) {
    list = list.filter((l) => props.selectedVolumeIds.includes(l.volume_id));
  }
  return list;
});

function formatLessonOption(les: LessonData): string {
  const vol = props.volumesList.find((v) => v.id === les.volume_id);
  const volPrefix = vol ? `${localizeVolumeTitle(vol, locale.value)} · ` : "";
  return `${volPrefix}${localizeLessonTitle(les.title, locale.value)} (${t("common.entriesCount", { count: les.entry_count ?? 0 })})`;
}

// Active filters count
const activeFilterCount = computed(() => {
  let count = 0;
  if (searchQuery.value.trim()) count++;
  if (filterVolumeId.value) count++;
  if (filterLessonId.value) count++;
  if (filterBox.value !== null) count++;
  if (filterDueOnly.value) count++;
  if (filterPos.value) count++;
  return count;
});

function resetFilters() {
  searchQuery.value = "";
  filterVolumeId.value = "";
  filterLessonId.value = "";
  filterBox.value = null;
  filterDueOnly.value = false;
  filterPos.value = "";
  sortOrder.value = "curriculum";
}

// Load all entries for the active corpus
async function loadEntries() {
  loading.value = true;
  try {
    allEntries.value = await storage.getStudyQueue({
      corpus_id: props.corpusId,
      due_only: false,
      shuffle: false,
    });
    await refreshPendingDelta();
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.corpusId,
  () => {
    closeEntryDetail();
    loadEntries();
  },
);

onMounted(() => {
  loadEntries();
});

// Helper for due checking (evaluated dynamically so newly added entries count as due)
function isDue(item: StudyCardItem): boolean {
  return item.next_due <= new Date().toISOString();
}

function nfcLower(text: string): string {
  return text.normalize("NFC").toLowerCase();
}

function foldLatinDiacritics(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

// Filtered & Sorted Entries
const filteredEntries = computed(() => {
  let list = allEntries.value;

  // 1. Scope Mode
  if (scopeMode.value === "selected") {
    if (props.selectedVolumeIds.length > 0) {
      list = list.filter((e) => props.selectedVolumeIds.includes(e.volume_id));
    }
    if (props.selectedLessonIds.length > 0) {
      list = list.filter(
        (e) => e.lesson_id && props.selectedLessonIds.includes(e.lesson_id),
      );
    }
  }

  // 2. Specific Volume Dropdown
  if (filterVolumeId.value) {
    list = list.filter((e) => e.volume_id === filterVolumeId.value);
  }

  // 3. Specific Lesson Dropdown
  if (filterLessonId.value) {
    list = list.filter((e) => e.lesson_id === filterLessonId.value);
  }

  // 4. Box Filter
  if (filterBox.value !== null) {
    list = list.filter((e) => e.box_number === filterBox.value);
  }

  // 5. Due Only
  if (filterDueOnly.value) {
    const now = new Date().toISOString();
    list = list.filter((e) => e.next_due <= now);
  }

  // 6. POS Filter
  if (filterPos.value) {
    list = list.filter((e) => {
      const p = (e.pos || "").toLowerCase();
      if (filterPos.value === "noun") {
        return (
          p.includes("noun") ||
          p.includes("subst") ||
          p === "n" ||
          (Boolean(e.gender) && !e.lemma_native.endsWith("ना"))
        );
      }
      if (filterPos.value === "verb") {
        return (
          p.includes("verb") ||
          p === "v" ||
          (e.lemma_native.endsWith("ना") && !e.gender)
        );
      }
      if (filterPos.value === "adj") {
        return p.includes("adj");
      }
      if (filterPos.value === "other") {
        return (
          !p.includes("noun") &&
          !p.includes("subst") &&
          !p.includes("verb") &&
          !p.includes("adj")
        );
      }
      return true;
    });
  }

  // 7. Full-text Search Query (with automatic transliteration & NFC/diacritic folding)
  if (debouncedSearchQuery.value.trim()) {
    const qRaw = debouncedSearchQuery.value.trim();
    const q = nfcLower(qRaw);
    const isDevaScript = langProfile.value.script === "Deva";
    const rawDevaHk = isDevaScript ? hkToDevanagariSync(qRaw) : "";
    const rawDevaIast = isDevaScript ? iastToDevanagariSync(qRaw) : "";
    const qDevaHk = isDevaScript
      ? (isHindi.value
          ? normalizeHindiDevanagariFromRoman(rawDevaHk)
          : rawDevaHk
        ).normalize("NFC")
      : "";
    const qDevaIast = isDevaScript
      ? (isHindi.value
          ? normalizeHindiDevanagariFromRoman(rawDevaIast)
          : rawDevaIast
        ).normalize("NFC")
      : "";
    const qIast = isDevaScript ? nfcLower(hkToIast(qRaw)) : "";
    const qGreekFromBeta =
      isGreek.value && !containsGreek(qRaw) ? betaCodeToGreek(qRaw) : "";
    const qGreekFromBetaNormalized = qGreekFromBeta
      ? langProfile.value.normalizeForSearch(qGreekFromBeta)
      : "";
    const qNormalized = langProfile.value.normalizeForSearch(qRaw);
    const qFolded = !/[\u0900-\u097f]/u.test(qRaw)
      ? foldLatinDiacritics(qRaw)
      : "";

    list = list.filter((e) => {
      const nativeNfc = e.lemma_native.normalize("NFC");
      if (
        nativeNfc.toLowerCase().includes(q) ||
        (qNormalized &&
          langProfile.value
            .normalizeForSearch(nativeNfc)
            .includes(qNormalized)) ||
        (qGreekFromBeta &&
          (nativeNfc.includes(qGreekFromBeta) ||
            langProfile.value
              .normalizeForSearch(nativeNfc)
              .includes(qGreekFromBetaNormalized))) ||
        (qDevaHk && nativeNfc.includes(qDevaHk)) ||
        (qDevaIast && nativeNfc.includes(qDevaIast))
      ) {
        return true;
      }
      const translitNfc = nfcLower(e.lemma_translit);
      if (
        translitNfc.includes(q) ||
        (qIast && translitNfc.includes(qIast)) ||
        (qFolded && foldLatinDiacritics(e.lemma_translit).includes(qFolded))
      ) {
        return true;
      }
      if (e.definitions.some((d) => nfcLower(d.meaning).includes(q))) {
        return true;
      }
      if (
        e.definitions.some((d) => nfcLower(d.notes || "").includes(q)) ||
        nfcLower(e.user_note || "").includes(q)
      ) {
        return true;
      }
      if (e.tags?.some((t) => nfcLower(t).includes(q))) {
        return true;
      }
      if (e.pos?.toLowerCase().includes(q)) return true;
      return false;
    });
  }

  // 8. Sorting
  const sorted = [...list];
  switch (sortOrder.value) {
    case "deva-asc":
      sorted.sort((a, b) =>
        sortCollator.compare(a.lemma_native, b.lemma_native),
      );
      break;
    case "translit-asc":
      sorted.sort((a, b) =>
        sortCollator.compare(a.lemma_translit, b.lemma_translit),
      );
      break;
    case "meaning-asc": {
      sorted.sort((a, b) => {
        const mA = (
          getLocalizedDefinitions(a.definitions, locale.value)[0]?.meaning || ""
        ).toLowerCase();
        const mB = (
          getLocalizedDefinitions(b.definitions, locale.value)[0]?.meaning || ""
        ).toLowerCase();
        return sortCollator.compare(mA, mB);
      });
      break;
    }
    case "box-asc":
      sorted.sort((a, b) => a.box_number - b.box_number);
      break;
    case "box-desc":
      sorted.sort((a, b) => b.box_number - a.box_number);
      break;
    default:
      // Keep natural order from corpus
      break;
  }

  return sorted;
});

// Online Dictionary Audit & Approval Flow
const showAuditModal = ref(false);
const auditRunning = ref(false);
const auditApplying = ref(false);
const auditDone = ref(0);
const auditTotal = ref(0);
const auditFindings = ref<AuditFinding[]>([]);
const selectedFindingKeys = ref<string[]>([]);
const auditApplyNotice = ref("");
let auditAbortController: AbortController | null = null;

function findingKey(item: AuditFinding): string {
  return `${item.entryId}::${item.issueType}`;
}

function hasSuggestion(item: AuditFinding): boolean {
  return Boolean(
    item.suggestedTranslit || item.suggestedPos || item.suggestedGender,
  );
}

const fixableFindingsCount = computed(() => {
  return auditFindings.value.filter(hasSuggestion).length;
});

async function runOnlineAudit() {
  if (!props.canEditCorpora) return;
  const targets = filteredEntries.value;
  if (targets.length === 0 || auditRunning.value) return;

  auditAbortController?.abort();
  auditAbortController = new AbortController();

  showAuditModal.value = true;
  auditRunning.value = true;
  auditDone.value = 0;
  auditTotal.value = targets.length;
  auditFindings.value = [];
  selectedFindingKeys.value = [];
  auditApplyNotice.value = "";

  try {
    const findings = await auditEntriesOnline(targets, props.langCode, {
      signal: auditAbortController.signal,
      onProgress: (done, total) => {
        auditDone.value = done;
        auditTotal.value = total;
      },
    });
    auditFindings.value = findings;
    selectedFindingKeys.value = findings.filter(hasSuggestion).map(findingKey);
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) {
      console.warn("Online audit failed:", err);
    }
  } finally {
    auditRunning.value = false;
    auditAbortController = null;
  }
}

function cancelOnlineAudit() {
  auditAbortController?.abort();
  auditRunning.value = false;
}

onUnmounted(() => {
  cancelOnlineAudit();
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  if (entryEditSavedTimer) clearTimeout(entryEditSavedTimer);
  if (explorerNoteSavedTimer) clearTimeout(explorerNoteSavedTimer);
  if (explorerSavedTimer) clearTimeout(explorerSavedTimer);
});

function closeAuditModal() {
  cancelOnlineAudit();
  showAuditModal.value = false;
}

function toggleAllFixable() {
  const fixable = auditFindings.value.filter(hasSuggestion).map(findingKey);
  if (selectedFindingKeys.value.length === fixable.length) {
    selectedFindingKeys.value = [];
  } else {
    selectedFindingKeys.value = fixable;
  }
}

async function applySelectedFixes() {
  if (!props.canEditCorpora || auditApplying.value) return;
  const selectedSet = new Set(selectedFindingKeys.value);
  const selectedFindings = auditFindings.value.filter((item) =>
    selectedSet.has(findingKey(item)),
  );
  if (selectedFindings.length === 0) return;

  auditApplying.value = true;
  try {
    const entryMap = new Map(allEntries.value.map((e) => [e.entry_id, e]));
    const patchMap = new Map<string, EntryPatch>();

    for (const item of selectedFindings) {
      const base = entryMap.get(item.entryId);
      if (!base) continue;
      const existing = patchMap.get(item.entryId) ?? {
        id: base.entry_id,
        lemma_native: base.lemma_native,
        lemma_translit: base.lemma_translit,
        pos: base.pos ?? null,
        gender: base.gender ?? null,
      };
      if (item.suggestedTranslit) {
        existing.lemma_translit = item.suggestedTranslit;
      }
      if (item.suggestedPos) {
        existing.pos = item.suggestedPos;
      }
      if (item.suggestedGender) {
        existing.gender = item.suggestedGender;
      }
      patchMap.set(item.entryId, existing);
    }

    const patches = Array.from(patchMap.values());
    const count = await storage.updateEntries(props.corpusId, patches);

    for (const patch of patches) {
      const target = entryMap.get(patch.id);
      if (target) {
        target.lemma_native = patch.lemma_native;
        target.lemma_translit = patch.lemma_translit;
        target.pos = patch.pos ?? undefined;
        target.gender = patch.gender ?? undefined;
      }
    }

    auditFindings.value = auditFindings.value.filter(
      (item) => !selectedSet.has(findingKey(item)),
    );
    selectedFindingKeys.value = [];
    auditApplyNotice.value = t("audit.appliedNotice", { count });
    await refreshPendingDelta();
    emit("entries-updated");
  } finally {
    auditApplying.value = false;
  }
}

async function refreshPendingDelta() {
  if (!props.canEditCorpora) {
    pendingDeltaItems.value = [];
    return;
  }
  const doc = await storage.getReviewDelta(props.corpusId, allEntries.value);
  pendingDeltaItems.value = doc.changes;
}

async function downloadReviewDelta() {
  const doc = await storage.getReviewDelta(props.corpusId, allEntries.value);
  pendingDeltaItems.value = doc.changes;
  const content = `${JSON.stringify(doc, null, 2)}\n`;
  downloadBlob(
    content,
    `${props.corpusId}_review_delta_${new Date().toISOString().slice(0, 10)}.json`,
    "application/json;charset=utf-8",
  );
}

async function discardStagedOverrides() {
  await storage.resetCorpusOverrides(props.corpusId);
  closeEntryDetail();
  await loadEntries();
  emit("entries-updated");
}

function formatDefsForDiff(
  defs: Array<{ meaning: string; notes?: string }>,
): string {
  return defs
    .map((d) => (d.notes ? `${d.meaning} [${d.notes}]` : d.meaning))
    .join(" · ");
}

function computeSnapshotDiffLines(
  cur: EntrySnapshot,
  next: EntrySnapshot,
): string[] {
  const lines: string[] = [];
  if (cur.lemma_native !== next.lemma_native) {
    lines.push(
      t("delta.diffNative", {
        cur: cur.lemma_native,
        next: next.lemma_native,
      }),
    );
  }
  if (cur.lemma_translit !== next.lemma_translit) {
    lines.push(
      t("delta.diffTranslit", {
        cur: cur.lemma_translit || "–",
        next: next.lemma_translit || "–",
      }),
    );
  }
  if ((cur.pos || "") !== (next.pos || "")) {
    lines.push(
      t("delta.diffPos", {
        cur: cur.pos || "–",
        next: next.pos || "–",
      }),
    );
  }
  if ((cur.gender || "") !== (next.gender || "")) {
    lines.push(
      t("delta.diffGender", {
        cur: cur.gender || "–",
        next: next.gender || "–",
      }),
    );
  }
  const curDefs = formatDefsForDiff(cur.definitions);
  const nextDefs = formatDefsForDiff(next.definitions);
  if (curDefs !== nextDefs) {
    lines.push(
      t("delta.diffMeaning", {
        cur: curDefs || "–",
        next: nextDefs || "–",
      }),
    );
  }
  const curTags = cur.tags.join(";");
  const nextTags = next.tags.join(";");
  if (curTags !== nextTags) {
    lines.push(
      t("delta.diffTags", {
        cur: curTags || "–",
        next: nextTags || "–",
      }),
    );
  }
  return lines;
}

const applicableDeltaCount = computed(() => {
  return incomingDeltaItems.value.filter((item) => item.applicable).length;
});

async function handleDeltaFileUpload(e: Event) {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  deltaModalError.value = "";
  deltaApplyNotice.value = "";
  incomingDeltaItems.value = [];
  selectedDeltaIds.value = [];
  deltaModalTitle.value = props.corpusTitle;

  try {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<ReviewDeltaDocument>;
    if (
      parsed?.schema !== "alexis-review-delta-v1" ||
      !Array.isArray(parsed.changes)
    ) {
      deltaModalError.value = t("delta.invalidSchema");
      showDeltaModal.value = true;
      return;
    }
    if (parsed.corpus_id && parsed.corpus_id !== props.corpusId) {
      deltaModalError.value = t("delta.wrongCorpus", {
        deltaCorpus: parsed.corpus_id,
        activeCorpus: props.corpusId,
      });
      showDeltaModal.value = true;
      return;
    }
    deltaModalTitle.value = parsed.corpus_title || props.corpusTitle;

    const entryMap = new Map(
      allEntries.value.map((item) => [item.entry_id, item]),
    );
    const liveBundle = await storage.getCorpusBundleAsync(props.corpusId);
    const bundleEntries = new Map(
      (liveBundle?.entries ?? []).map((item) => [item.id, item]),
    );

    const rows = parsed.changes.map((change) => {
      const currentItem =
        entryMap.get(change.id) ?? bundleEntries.get(change.id);
      const currentSnapshot = currentItem
        ? toEntrySnapshot(currentItem)
        : change.before;
      const diffs = computeSnapshotDiffLines(currentSnapshot, change.after);
      return {
        ...change,
        diffs,
        applicable: diffs.length > 0,
      };
    });

    incomingDeltaItems.value = rows;
    selectedDeltaIds.value = rows.filter((r) => r.applicable).map((r) => r.id);
    showDeltaModal.value = true;
  } catch (err) {
    deltaModalError.value = t("delta.readFailed", {
      error: err instanceof Error ? err.message : String(err),
    });
    showDeltaModal.value = true;
  } finally {
    target.value = "";
  }
}

function toggleAllApplicableDeltas() {
  const applicableIds = incomingDeltaItems.value
    .filter((item) => item.applicable)
    .map((item) => item.id);
  if (selectedDeltaIds.value.length === applicableIds.length) {
    selectedDeltaIds.value = [];
  } else {
    selectedDeltaIds.value = applicableIds;
  }
}

async function applySelectedDeltas() {
  if (!props.canEditCorpora || deltaApplying.value) return;
  const selectedSet = new Set(selectedDeltaIds.value);
  const chosen = incomingDeltaItems.value.filter(
    (item) => item.applicable && selectedSet.has(item.id),
  );
  if (chosen.length === 0) return;

  deltaApplying.value = true;
  try {
    const patches: EntryPatch[] = chosen.map((item) => ({
      id: item.id,
      lemma_native: item.after.lemma_native,
      lemma_translit: item.after.lemma_translit,
      pos: item.after.pos ?? null,
      gender: item.after.gender ?? null,
      definitions: item.after.definitions.map((d) => ({ ...d })),
      tags: [...item.after.tags],
    }));

    const count = await storage.updateEntries(props.corpusId, patches);
    const entryMap = new Map(allEntries.value.map((e) => [e.entry_id, e]));
    for (const patch of patches) {
      const target = entryMap.get(patch.id);
      if (target) {
        target.lemma_native = patch.lemma_native;
        target.lemma_translit = patch.lemma_translit;
        target.pos = patch.pos ?? undefined;
        target.gender = patch.gender ?? undefined;
        target.definitions = (patch.definitions ?? []).map((d) => ({ ...d }));
        target.tags = [...(patch.tags ?? [])];
      }
    }

    for (const row of incomingDeltaItems.value) {
      if (selectedSet.has(row.id)) {
        row.applicable = false;
        row.diffs = [];
      }
    }
    selectedDeltaIds.value = [];
    deltaApplyNotice.value = t("delta.appliedNotice", { count });
    await refreshPendingDelta();
    emit("entries-updated");
  } finally {
    deltaApplying.value = false;
  }
}

// Format helpers
function formatPosShort(pos?: string | null): string {
  if (!pos) return "";
  const p = pos.toLowerCase();
  if (p.includes("noun") || p.includes("subst")) return t("pos.short.noun");
  if (p.includes("verb")) return t("pos.short.verb");
  if (p.includes("adj")) return t("pos.short.adj");
  if (p.includes("adv")) return t("pos.short.adv");
  if (p.includes("pron")) return t("pos.short.pron");
  if (p.includes("num")) return t("pos.short.num");
  if (p.includes("interj")) return t("pos.short.interj");
  if (p.includes("conj") || p.includes("konj")) return t("pos.short.conj");
  if (p.includes("part") || p.includes("ptk")) return t("pos.short.part");
  if (p.includes("prep") || p.includes("präp")) return t("pos.short.prep");
  if (p.includes("postp")) return t("pos.short.postp");
  if (p.includes("ind")) return t("pos.short.ind");
  return pos;
}

function formatPosFull(pos?: string | null): string {
  if (!pos) return "";
  const p = pos.toLowerCase();
  if (p.includes("noun") || p.includes("subst")) return t("pos.noun");
  if (p.includes("verb")) return t("pos.verb");
  if (p.includes("adj")) return t("pos.adj");
  if (p.includes("adv")) return t("pos.adv");
  if (p.includes("pron")) return t("pos.pron");
  if (p.includes("num")) return t("pos.num");
  if (p.includes("interj")) return t("pos.interj");
  if (p.includes("conj") || p.includes("konj")) return t("pos.conj");
  if (p.includes("part") || p.includes("ptk")) return t("pos.part");
  if (p.includes("prep") || p.includes("präp")) return t("pos.prep");
  if (p.includes("postp")) return t("pos.postp");
  if (p.includes("ind")) return t("pos.ind");
  return pos;
}

function formatGenderFull(gender?: string | null): string {
  if (!gender || gender === "-") return "";
  const g = gender.toLowerCase();
  if (g === "m") return t("gender.full.m");
  if (g === "f") return t("gender.full.f");
  if (g === "n") return t("gender.full.n");
  if (g === "m/f") return t("gender.full.mf");
  return gender;
}

function formatMeanings(item: StudyCardItem): string {
  return getLocalizedDefinitions(item.definitions, locale.value)
    .map((d) => d.meaning)
    .join("; ");
}

function getMeaningFallbackLang(item: StudyCardItem): string {
  const defs = getLocalizedDefinitions(item.definitions, locale.value);
  const firstLang = defs[0]?.lang?.toLowerCase().trim() ?? "";
  if (!firstLang || firstLang === locale.value) return "";
  return firstLang.toUpperCase();
}

function formatLessonLabel(item: StudyCardItem): string {
  const vol = props.volumesList.find((v) => v.id === item.volume_id);
  const vTitle = vol ? localizeVolumeTitle(vol, locale.value) : item.volume_id;
  const les = props.lessonsList.find((l) => l.id === item.lesson_id);
  const lTitle = les
    ? les.title.replace(/(?:Lektion|Lesson)\s*/i, "L")
    : item.lesson_id || "";
  return `${vTitle} · ${lTitle}`;
}

function getLessonTitle(lessonId?: string): string {
  if (!lessonId) return "";
  const les = props.lessonsList.find((l) => l.id === lessonId);
  return les ? localizeLessonTitle(les.title, locale.value) : lessonId;
}

// Inspect & Paradigms
function closeEntryDetail() {
  selectedEntry.value = null;
  editingEntry.value = false;
  entryEditSaved.value = false;
}

function toggleEntryDetail(item: StudyCardItem) {
  if (selectedEntry.value?.entry_id === item.entry_id) {
    closeEntryDetail();
  } else {
    selectedEntry.value = item;
    editingEntry.value = false;
    entryEditSaved.value = false;
    explorerNoteDraft.value = item.user_note || "";
    explorerNoteSaved.value = false;
  }
}

function startEntryEdit() {
  if (!props.canEditCorpora || !selectedEntry.value) return;
  const item = selectedEntry.value;
  editNativeDraft.value = item.lemma_native;
  editTranslitDraft.value = item.lemma_translit;
  editPosDraft.value = item.pos || "";
  editGenderDraft.value = item.gender && item.gender !== "-" ? item.gender : "";
  editDefinitionsDraft.value =
    item.definitions.length > 0
      ? item.definitions.map((d) => ({
          lang: d.lang || "de",
          meaning: d.meaning,
          notes: d.notes || "",
        }))
      : [{ lang: "de", meaning: "", notes: "" }];
  editTagsDraft.value = (item.tags || []).join("; ");
  editReviewerCommentDraft.value =
    storage.getEntryOverride(item.entry_id)?.reviewer_comment || "";
  entryEditSaved.value = false;
  editingEntry.value = true;
}

const canSaveEntryEdit = computed(() => {
  return (
    Boolean(editNativeDraft.value.trim()) &&
    editDefinitionsDraft.value.some((d) => d.meaning.trim().length > 0)
  );
});

const addGlosbeUrl = computed(() => {
  if (!isHindi.value) return "";
  const term =
    addFormNative.value.trim() || mcgregorResult.value?.queryDeva?.trim() || "";
  return term ? buildGlosbeHindiDeUrl(term) : "";
});

const addGreekLogeionUrl = computed(() => {
  if (!isGreek.value) return "";
  const raw = addFormNative.value.trim() || addFormTranslit.value.trim();
  if (!raw) return "";
  const head = containsGreek(raw) ? raw : betaCodeToGreek(raw);
  const links = buildAncientGreekLinks(head);
  return (
    links.find((l) => l.url.includes("logeion"))?.url ?? links[0]?.url ?? ""
  );
});

function getDefaultAddVolumeAndLesson(): {
  volumeId: string;
  lessonNumber: number;
} {
  const volumeId =
    filterVolumeId.value ||
    props.selectedVolumeIds[0] ||
    props.volumesList[0]?.id ||
    "v1";
  const volLessons = props.lessonsList.filter((l) => l.volume_id === volumeId);
  const highest = volLessons.reduce(
    (max, les) => Math.max(max, les.lesson_number || 1),
    1,
  );
  return { volumeId, lessonNumber: highest };
}

function resetAddWordFields(keepTarget = false) {
  addFormTranslit.value = "";
  addFormNative.value = "";
  addNativeManuallyEdited.value = false;
  addTranslitManuallyEdited.value = false;
  addFormMeaningDe.value = "";
  addFormPos.value = "";
  addFormGender.value = "";
  addFormNotes.value = "";
  addFormError.value = "";
  mcgregorResult.value = null;
  mcgregorLoading.value = false;
  mcgregorLookupSeq++;
  if (!keepTarget) {
    const def = getDefaultAddVolumeAndLesson();
    addFormVolumeId.value = def.volumeId;
    addFormLessonNumber.value = def.lessonNumber;
    addFormTags.value = "";
  }
}

function openAddEntryModal() {
  if (!props.canEditCorpora || props.isReviewMode) return;
  addFormNotice.value = "";
  resetAddWordFields(false);
  showAddModal.value = true;
  void nextTick(() => {
    addTranslitInputRef.value?.focus();
  });
}

const addTranslitManuallyEdited = ref(false);

function onAddTranslitInput() {
  const clean = addFormTranslit.value.trim();
  addTranslitManuallyEdited.value = Boolean(clean);
  if (addNativeManuallyEdited.value) return;
  if (!clean) {
    addFormNative.value = "";
    return;
  }
  if (isGreek.value) {
    addFormNative.value = containsGreek(clean)
      ? clean.normalize("NFC")
      : betaCodeToGreek(clean);
    return;
  }
  const rawDeva = isHarvardKyotoInput(clean, false)
    ? hkToDevanagariSync(clean)
    : iastToDevanagariSync(clean.toLowerCase());
  addFormNative.value = isHindi.value
    ? normalizeHindiDevanagariFromRoman(rawDeva)
    : rawDeva;
}

function onAddNativeInput() {
  addNativeManuallyEdited.value = true;
  if (isGreek.value && !addTranslitManuallyEdited.value) {
    const clean = addFormNative.value.trim();
    addFormTranslit.value = clean ? greekToLatinTranslit(clean) : "";
  }
}

function fillGreekLatinTranslit() {
  const clean = addFormNative.value.trim();
  if (!clean) return;
  addFormTranslit.value = greekToLatinTranslit(clean);
  addTranslitManuallyEdited.value = true;
}

function applyMcGregorEntry(entry: McGregorEntry) {
  if (
    entry.headwordDeva &&
    (!addNativeManuallyEdited.value || !addFormNative.value.trim())
  ) {
    addFormNative.value = entry.headwordDeva;
    addNativeManuallyEdited.value = false;
  }
  if (entry.pos) {
    addFormPos.value = entry.pos;
  }
  if (entry.gender) {
    addFormGender.value = entry.gender;
  } else if (entry.pos && entry.pos !== "noun") {
    addFormGender.value = "";
  }
}

function applyGermanSuggestion(suggestion: string) {
  const clean = suggestion.trim();
  if (!clean) return;
  const current = addFormMeaningDe.value.trim();
  if (!current) {
    addFormMeaningDe.value = clean;
    return;
  }
  const existing = new Set(
    current
      .split(";")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  const toAdd = clean
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s && !existing.has(s.toLowerCase()));
  if (toAdd.length > 0) {
    addFormMeaningDe.value = `${current}; ${toAdd.join("; ")}`;
  }
}

async function runMcGregorLookup() {
  if (!isHindi.value) return;
  const query = addFormTranslit.value.trim() || addFormNative.value.trim();
  if (!query) return;

  const seq = ++mcgregorLookupSeq;
  mcgregorLoading.value = true;
  addFormError.value = "";
  try {
    const result = await lookupMcGregor(query);
    if (seq !== mcgregorLookupSeq) return;
    mcgregorResult.value = result;
    if (result.queryDeva && !addNativeManuallyEdited.value) {
      addFormNative.value = result.queryDeva;
    }
    if (result.queryIast && !addFormTranslit.value.trim()) {
      addFormTranslit.value = result.queryIast;
    }
    const hit =
      result.entries.find((e) => e.headwordDeva === result.queryDeva) ?? null;
    if (hit) {
      if (hit.pos && !addFormPos.value) {
        addFormPos.value = hit.pos;
      }
      if (hit.gender && !addFormGender.value) {
        addFormGender.value = hit.gender;
      }
    }
  } finally {
    if (seq === mcgregorLookupSeq) {
      mcgregorLoading.value = false;
    }
  }
}

async function saveNewEntry(keepOpen: boolean) {
  if (!props.canEditCorpora || props.isReviewMode || savingNewEntry.value) {
    return;
  }
  addFormError.value = "";
  const cleanNative = addFormNative.value.trim();
  const cleanTranslit = addFormTranslit.value.trim();
  const cleanMeaning = addFormMeaningDe.value.trim();
  const cleanPos = addFormPos.value.trim();
  const cleanGender = addFormGender.value.trim();
  const lessonNum = Math.max(1, Math.trunc(addFormLessonNumber.value) || 1);

  if (!cleanTranslit || !cleanNative || !cleanMeaning) {
    addFormError.value = t("addWord.missingFields");
    return;
  }
  if (isHindi.value && cleanPos === "noun" && !cleanGender) {
    addFormError.value = t("addWord.missingHindiGender");
    return;
  }

  savingNewEntry.value = true;
  try {
    const parsedTags = addFormTags.value
      .split(/[;,]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const created = await storage.addEntry(props.corpusId, {
      volume_id: addFormVolumeId.value || props.volumesList[0]?.id || "v1",
      lesson_number: lessonNum,
      lemma_native: cleanNative,
      lemma_translit: cleanTranslit,
      pos: cleanPos || null,
      gender: cleanGender || null,
      meaning_de: cleanMeaning,
      notes: addFormNotes.value.trim(),
      tags: parsedTags,
    });

    await loadEntries();
    if (
      scopeMode.value === "selected" &&
      ((props.selectedVolumeIds.length > 0 &&
        !props.selectedVolumeIds.includes(created.volume_id)) ||
        (props.selectedLessonIds.length > 0 &&
          created.lesson_id &&
          !props.selectedLessonIds.includes(created.lesson_id)))
    ) {
      scopeMode.value = "all";
    }
    if (filterVolumeId.value && filterVolumeId.value !== created.volume_id) {
      filterVolumeId.value = "";
    }
    if (filterLessonId.value && filterLessonId.value !== created.lesson_id) {
      filterLessonId.value = "";
    }
    emit("entries-updated");

    const savedMsg = t("addWord.savedMsg", {
      native: created.lemma_native,
      translit: created.lemma_translit,
    });
    if (keepOpen) {
      addFormNotice.value = savedMsg;
      resetAddWordFields(true);
      await nextTick();
      addTranslitInputRef.value?.focus();
    } else {
      showAddModal.value = false;
      explorerSavedNotice.value = savedMsg;
      if (explorerSavedTimer) clearTimeout(explorerSavedTimer);
      explorerSavedTimer = setTimeout(() => {
        explorerSavedNotice.value = "";
      }, 4000);
    }
  } catch (err: unknown) {
    addFormError.value =
      err instanceof Error ? err.message : t("addWord.saveFailed");
  } finally {
    savingNewEntry.value = false;
  }
}

async function saveEntryEdit() {
  if (
    !props.canEditCorpora ||
    !selectedEntry.value ||
    !canSaveEntryEdit.value ||
    savingEntryEdit.value
  ) {
    return;
  }
  savingEntryEdit.value = true;
  try {
    const cleanedDefs = editDefinitionsDraft.value
      .map((d) => ({
        lang: d.lang || "de",
        meaning: d.meaning.trim(),
        ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      }))
      .filter((d) => d.meaning.length > 0);
    const cleanedTags = editTagsDraft.value
      .split(/[;,]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const cleanGender = editGenderDraft.value.trim();
    const cleanComment = editReviewerCommentDraft.value.trim();
    const patch: EntryPatch = {
      id: selectedEntry.value.entry_id,
      lemma_native: editNativeDraft.value.trim(),
      lemma_translit: editTranslitDraft.value.trim(),
      pos: editPosDraft.value.trim() || null,
      gender: cleanGender && cleanGender !== "-" ? cleanGender : null,
      definitions: cleanedDefs,
      tags: cleanedTags,
      ...(props.isReviewMode
        ? { reviewer_comment: cleanComment }
        : cleanComment
          ? { reviewer_comment: cleanComment }
          : {}),
    };

    await storage.updateEntries(props.corpusId, [patch]);

    selectedEntry.value.lemma_native = patch.lemma_native;
    selectedEntry.value.lemma_translit = patch.lemma_translit;
    selectedEntry.value.pos = patch.pos ?? undefined;
    selectedEntry.value.gender = patch.gender ?? undefined;
    selectedEntry.value.definitions = cleanedDefs.map((d) => ({ ...d }));
    selectedEntry.value.tags = [...cleanedTags];

    const target = allEntries.value.find(
      (e) => e.entry_id === selectedEntry.value?.entry_id,
    );
    if (target) {
      target.lemma_native = patch.lemma_native;
      target.lemma_translit = patch.lemma_translit;
      target.pos = patch.pos ?? undefined;
      target.gender = patch.gender ?? undefined;
      target.definitions = cleanedDefs.map((d) => ({ ...d }));
      target.tags = [...cleanedTags];
    }

    editingEntry.value = false;
    entryEditSaved.value = true;
    if (entryEditSavedTimer) clearTimeout(entryEditSavedTimer);
    entryEditSavedTimer = setTimeout(() => {
      entryEditSaved.value = false;
    }, 2000);
    await refreshPendingDelta();
    emit("entries-updated");
  } finally {
    savingEntryEdit.value = false;
  }
}

async function saveExplorerNote() {
  if (!selectedEntry.value) return;
  const saved = await storage.saveUserNote(
    selectedEntry.value.entry_id,
    explorerNoteDraft.value,
  );
  selectedEntry.value.user_note = saved;
  const target = allEntries.value.find(
    (e) => e.entry_id === selectedEntry.value?.entry_id,
  );
  if (target) {
    target.user_note = saved;
  }
  explorerNoteSaved.value = true;
  if (explorerNoteSavedTimer) clearTimeout(explorerNoteSavedTimer);
  explorerNoteSavedTimer = setTimeout(() => {
    explorerNoteSaved.value = false;
  }, 2000);
}

const nounDeclension = computed<HindiNounDeclension | null>(() => {
  if (!isHindi.value || !selectedEntry.value) return null;
  const p = (selectedEntry.value.pos || "").toLowerCase();
  const isN =
    p.includes("noun") ||
    p.includes("subst") ||
    p === "n" ||
    (Boolean(selectedEntry.value.gender) &&
      !selectedEntry.value.lemma_native.endsWith("ना"));
  if (!isN) return null;
  return getHindiNounDeclension(
    selectedEntry.value.lemma_native,
    selectedEntry.value.lemma_translit,
    selectedEntry.value.gender,
    locale.value,
  );
});

const verbParadigm = computed<HindiVerbParadigm | null>(() => {
  if (!isHindi.value || !selectedEntry.value) return null;
  const p = (selectedEntry.value.pos || "").toLowerCase();
  const isV =
    p.includes("verb") ||
    p === "v" ||
    (selectedEntry.value.lemma_native.endsWith("ना") &&
      !selectedEntry.value.gender);
  if (!isV) return null;
  return getHindiVerbParadigm(
    selectedEntry.value.lemma_native,
    selectedEntry.value.lemma_translit,
    locale.value,
  );
});

// Practice actions
function speakItem(item: StudyCardItem) {
  speechService.speak(item.lemma_native, props.langCode, {
    entryId: item.entry_id,
  });
}

function practiceFilteredSelection() {
  if (filteredEntries.value.length === 0) return;
  emit("practice-selection", filteredEntries.value);
}

function practiceSingleEntry(item: StudyCardItem) {
  selectedEntry.value = null;
  emit("practice-selection", [item]);
}

// Transliteration Search Toggle
async function toggleSearchTransliteration() {
  const q = searchQuery.value.trim();
  if (!q) return;
  if (isGreek.value) {
    searchQuery.value = containsGreek(q)
      ? greekToBetaCode(q)
      : betaCodeToGreek(q);
    return;
  }
  searchQuery.value = await toggleTransliteration(q, "iast");
}

function buildFilteredTsvRows(includeCurriculumLabels: boolean): string {
  const header = includeCurriculumLabels
    ? locale.value === "en"
      ? `${isGreek.value ? "Greek" : "Devanagari"}\tTransliteration\tPOS\tGender\tMeaning\tCurriculum\tBox\tNotes`
      : `${isGreek.value ? "Griechisch" : "Devanagari"}\tUmschrift\tWortart\tGenus\tBedeutung\tGliederung\tBox\tNotizen`
    : TSV_EXPORT_HEADER;
  const rows = filteredEntries.value.map((e) => {
    if (includeCurriculumLabels) {
      const meanings = sanitizeTsvField(formatMeanings(e));
      const notes = formatCombinedNotes(e.definitions, e.user_note);
      return [
        e.lemma_native,
        e.lemma_translit,
        e.pos || "",
        e.gender || "",
        meanings,
        formatLessonLabel(e),
        `Box ${e.box_number}`,
        notes,
      ]
        .map((cell) => formatTsvCell(cell))
        .join("\t");
    }
    const les = e.lesson_id
      ? props.lessonsList.find((l) => l.id === e.lesson_id)
      : undefined;
    const lesNum = les
      ? les.lesson_number
      : e.lesson_id
        ? e.lesson_id.replace(/^.*_l0?/, "")
        : "1";
    return formatStandardTsvRow(e, lesNum, e.user_note);
  });
  return [header, ...rows].join("\n");
}

// Download Filtered as TSV
function downloadFilteredTSV() {
  if (filteredEntries.value.length === 0) return;
  const tsvText = buildFilteredTsvRows(false);
  const filename = `${props.corpusId}_export_${filteredEntries.value.length}_vokabeln.tsv`;
  downloadTSV(tsvText, filename);
}

// Copy as TSV
async function copyAsTSV() {
  const tsvText = buildFilteredTsvRows(true);
  try {
    await navigator.clipboard.writeText(tsvText);
    copyStatus.value = true;
    setTimeout(() => {
      copyStatus.value = false;
    }, 2500);
  } catch (err) {
    console.warn("Clipboard write failed:", err);
  }
}

// Row selection & Copy to Custom Corpus (Option A complement)
const selectedRowIds = ref<string[]>([]);
const selectedRowSet = computed(() => new Set(selectedRowIds.value));
const allVisibleSelected = computed(
  () =>
    filteredEntries.value.length > 0 &&
    filteredEntries.value.every((item) =>
      selectedRowSet.value.has(item.entry_id),
    ),
);
const copySelectionCount = computed(() =>
  selectedRowIds.value.length > 0
    ? selectedRowIds.value.length
    : filteredEntries.value.length,
);

function toggleRowSelection(entryId: string) {
  if (selectedRowSet.value.has(entryId)) {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== entryId);
  } else {
    selectedRowIds.value = [...selectedRowIds.value, entryId];
  }
}

function toggleSelectAllVisible() {
  const visibleIds = filteredEntries.value.map((e) => e.entry_id);
  const visibleSet = new Set(visibleIds);
  if (allVisibleSelected.value) {
    selectedRowIds.value = selectedRowIds.value.filter(
      (id) => !visibleSet.has(id),
    );
  } else {
    const merged = new Set([...selectedRowIds.value, ...visibleIds]);
    selectedRowIds.value = Array.from(merged);
  }
}

watch(
  () => props.corpusId,
  () => {
    selectedRowIds.value = [];
  },
);

const showCopyModal = ref(false);
const copySourceItems = ref<StudyCardItem[]>([]);
const copyTargetCorpusId = ref("");
const copyTargetVolumes = ref<VolumeData[]>([]);
const copyVolumeId = ref("v1");
const copyLessonNumber = ref<number>(1);
const copyExtraTags = ref("");
const copyExtraNotes = ref("");
const copyModalError = ref("");
const copyingEntries = ref(false);
const showInlineNewCorpus = ref(false);
const copyNewCorpusTitle = ref("");
const creatingInlineCorpus = ref(false);
const localCreatedCorpora = ref<CorpusMeta[]>([]);

const sameLangCustomCorpora = computed(() => {
  const lang = props.langCode.toLowerCase().trim();
  const byId = new Map<string, CorpusMeta>();
  for (const corp of [
    ...(props.availableCorpora ?? []),
    ...localCreatedCorpora.value,
  ]) {
    if (
      !isCanonicalCorpus(corp.id) &&
      corp.lang_code.toLowerCase().trim() === lang
    ) {
      byId.set(corp.id, corp);
    }
  }
  return Array.from(byId.values());
});

watch(copyTargetCorpusId, async (newId) => {
  if (!newId) {
    copyTargetVolumes.value = [];
    copyVolumeId.value = "v1";
    return;
  }
  const vols = await storage.listVolumes(newId);
  copyTargetVolumes.value = vols;
  copyVolumeId.value = vols[0]?.id || "v1";
});

async function openCopyToCorpusModal(items: StudyCardItem[]) {
  if (items.length === 0) return;
  copySourceItems.value = items;
  copyModalError.value = "";
  copyLessonNumber.value = 1;
  copyExtraTags.value = "";
  copyExtraNotes.value = "";
  copyNewCorpusTitle.value = "";

  const available = sameLangCustomCorpora.value;
  if (available.length > 0) {
    const preferred =
      available.find((c) => c.id !== props.corpusId) ?? available[0];
    copyTargetCorpusId.value = preferred.id;
    showInlineNewCorpus.value = false;
    const vols = await storage.listVolumes(preferred.id);
    copyTargetVolumes.value = vols;
    copyVolumeId.value = vols[0]?.id || "v1";
  } else {
    copyTargetCorpusId.value = "";
    copyTargetVolumes.value = [];
    copyVolumeId.value = "v1";
    showInlineNewCorpus.value = true;
  }
  showCopyModal.value = true;
}

function openCopySelectionModal() {
  const items =
    selectedRowIds.value.length > 0
      ? allEntries.value.filter((e) => selectedRowSet.value.has(e.entry_id))
      : filteredEntries.value;
  void openCopyToCorpusModal(items);
}

async function createInlineCorpus() {
  const title = copyNewCorpusTitle.value.trim();
  if (!title || creatingInlineCorpus.value) return;
  creatingInlineCorpus.value = true;
  copyModalError.value = "";
  try {
    const created = await storage.createCorpus({
      title,
      lang_code: props.langCode,
      initial_volume_title: locale.value === "en" ? "Volume 1" : "Band 1",
    });
    localCreatedCorpora.value = [...localCreatedCorpora.value, created];
    copyTargetCorpusId.value = created.id;
    copyNewCorpusTitle.value = "";
    showInlineNewCorpus.value = false;
    emit("corpora-updated");
  } catch (err: unknown) {
    copyModalError.value =
      err instanceof Error ? err.message : t("createCorpus.createFailed");
  } finally {
    creatingInlineCorpus.value = false;
  }
}

async function submitCopyToCorpus() {
  if (copyingEntries.value) return;
  copyModalError.value = "";
  const targetId = copyTargetCorpusId.value.trim();
  if (!targetId) {
    copyModalError.value = t("copyModal.missingCorpusError");
    return;
  }

  const vol = copyVolumeId.value.trim() || "v1";
  const les = Math.max(1, Math.trunc(copyLessonNumber.value) || 1);
  const extraTags = copyExtraTags.value
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const extraNotes = copyExtraNotes.value.trim();

  copyingEntries.value = true;
  try {
    const { added, merged } = await storage.copyEntriesToCorpus(
      targetId,
      copySourceItems.value.map((sourceEntry) => ({
        sourceEntry,
        volumeId: vol,
        lessonNumber: les,
        extraTags,
        extraNotes,
      })),
    );
    const targetTitle =
      sameLangCustomCorpora.value.find((c) => c.id === targetId)?.title ||
      targetId;
    selectedRowIds.value = [];
    showCopyModal.value = false;
    explorerSavedNotice.value = t("copyModal.copiedNotice", {
      added,
      merged,
      target: targetTitle,
      volume: vol,
      lesson: les,
    });
    emit("corpora-updated");
    if (targetId === props.corpusId) {
      await loadEntries();
      emit("entries-updated");
    }
  } catch (err: unknown) {
    copyModalError.value = err instanceof Error ? err.message : String(err);
  } finally {
    copyingEntries.value = false;
  }
}
</script>

<style scoped>
.vocabulary-explorer {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 0 2rem 0;
}

/* Header */
.explorer-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1.5rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.header-titles h2 {
  font-size: 1.75rem;
  margin-bottom: 0.35rem;
  color: var(--text-primary);
}

.header-desc {
  color: var(--text-muted);
  font-size: 0.95rem;
}

.readonly-mode-hint {
  margin-top: 0.5rem;
  padding: 0.55rem 0.85rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 0.86rem;
  line-height: 1.45;
}

.btn-inline-link {
  color: var(--accent-gold);
  font-weight: 600;
  text-decoration: underline;
  padding: 0;
  margin: 0;
  font-size: inherit;
}

.header-actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  flex-wrap: wrap;
}

.btn-practice-selection {
  background: var(--accent-gold);
  color: #ffffff;
  padding: 0.65rem 1.25rem;
  border-radius: 6px;
  font-weight: 600;
  font-size: 0.95rem;
  transition: all 0.2s ease;
  box-shadow: 0 2px 6px rgba(180, 83, 9, 0.25);
}

.btn-practice-selection:hover:not(:disabled) {
  background: var(--accent-gold-hover);
  transform: translateY(-1px);
}

.btn-practice-selection:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-copy-tsv {
  background: var(--bg-surface);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  padding: 0.65rem 1rem;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.2s ease;
}

.btn-copy-tsv:hover:not(:disabled) {
  background: var(--bg-surface-elevated);
  border-color: var(--accent-gold);
}

/* Filter Toolbar */
.filter-toolbar {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  box-shadow: var(--card-shadow);
}

.search-box {
  display: flex;
  align-items: center;
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.5rem 0.85rem;
  gap: 0.65rem;
  transition: border-color 0.2s;
}

.search-box:focus-within {
  border-color: var(--accent-gold);
  box-shadow: 0 0 0 2px rgba(180, 83, 9, 0.15);
}

.search-icon {
  font-size: 1.1rem;
  opacity: 0.7;
}

.search-input {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 1rem;
  font-family: inherit;
  outline: none;
}

.clear-search-btn {
  color: var(--text-muted);
  font-size: 1rem;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
}

.clear-search-btn:hover {
  color: var(--text-primary);
}

.translit-convert-btn {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--accent-gold);
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.translit-convert-btn:hover {
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
  min-width: 90px;
}

.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.pill-btn {
  background: var(--bg-surface-elevated);
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
  padding: 0.35rem 0.75rem;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 500;
  transition: all 0.15s ease;
}

.pill-btn:hover {
  border-color: var(--accent-gold);
  color: var(--text-primary);
}

.pill-btn.active {
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
  font-weight: 600;
}

.box-pill-1.active { background: #ef4444; border-color: #ef4444; }
.box-pill-2.active { background: #f59e0b; border-color: #f59e0b; }
.box-pill-3.active { background: #3b82f6; border-color: #3b82f6; }
.box-pill-4.active { background: #6366f1; border-color: #6366f1; }
.box-pill-5.active { background: #10b981; border-color: #10b981; }
.box-pill-due.active { background: #dc2626; border-color: #dc2626; }

.filter-select {
  background: var(--bg-surface-elevated);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  padding: 0.4rem 0.75rem;
  border-radius: 6px;
  font-size: 0.85rem;
  outline: none;
  font-family: inherit;
}

.filter-select:focus {
  border-color: var(--accent-gold);
}

/* Results Meta Bar */
.results-meta-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
  color: var(--text-muted);
  padding: 0 0.25rem;
}

.active-filter-badge {
  color: var(--accent-gold);
  font-weight: 600;
  margin-left: 0.35rem;
}

.btn-text-link {
  color: var(--accent-gold);
  font-size: 0.85rem;
  text-decoration: underline;
}

/* Table Card */
.table-card {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: var(--card-shadow);
}

.table-responsive {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.scholarly-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.92rem;
}

.scholarly-table th {
  background: var(--bg-surface);
  color: var(--text-primary);
  padding: 0.75rem 0.7rem;
  font-weight: 600;
  font-size: 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.scholarly-table td {
  padding: 0.75rem 0.7rem;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.table-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.table-row:hover {
  background-color: var(--bg-surface);
}

.table-row.row-active {
  background-color: rgba(180, 83, 9, 0.08);
}

.col-select {
  width: 34px;
  text-align: center;
}

.col-select input[type="checkbox"] {
  cursor: pointer;
  width: 1rem;
  height: 1rem;
  accent-color: var(--accent-gold);
}

.col-num {
  width: 40px;
  color: var(--text-muted);
  font-size: 0.8rem;
  text-align: center;
}

.col-native {
  white-space: nowrap;
}

.native-lemma-row {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-table-speak {
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--accent-gold);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0.85;
  transition: all 0.15s ease;
}

.btn-table-speak .speaker-icon {
  width: 14px;
  height: 14px;
}

.btn-table-speak:hover {
  opacity: 1;
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
  transform: scale(1.1);
}

.lemma-highlight {
  font-size: 1.3rem;
  font-weight: 600;
  color: var(--text-primary);
}

.col-translit {
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 1.05rem;
  color: var(--text-secondary);
}

.grammar-badges {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.pos-badge {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  font-weight: 500;
}

.gender-badge {
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  font-weight: 600;
}

.gender-m {
  background: var(--gender-m-bg);
  color: var(--gender-m-text);
  border: 1px solid var(--gender-m-border);
}

.gender-f {
  background: var(--gender-f-bg);
  color: var(--gender-f-text);
  border: 1px solid var(--gender-f-border);
}

.gender-n {
  background: var(--gender-n-bg);
  color: var(--gender-n-text);
  border: 1px solid var(--gender-n-border);
}

.meaning-text {
  font-weight: 500;
  color: var(--text-primary);
  line-height: 1.4;
}

.item-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.25rem;
}

.tag-pill {
  font-size: 0.72rem;
  color: var(--text-muted);
  background: var(--bg-surface);
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  white-space: nowrap;
}

.col-meaning {
  min-width: 170px;
}

.col-actions {
  width: 64px;
  text-align: center;
  white-space: nowrap;
}

.origin-label {
  font-size: 0.8rem;
  color: var(--text-muted);
  white-space: nowrap;
}

.col-box {
  white-space: nowrap;
}

.box-badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.2rem 0.5rem;
  border-radius: 12px;
  display: inline-block;
}

.box-1 { background: #fee2e2; color: #b91c1c; }
.box-2 { background: #fef3c7; color: #b45309; }
.box-3 { background: #dbeafe; color: #1d4ed8; }
.box-4 { background: #e0e7ff; color: #4338ca; }
.box-5 { background: #d1fae5; color: #047857; }

.due-dot {
  color: #dc2626;
  font-size: 0.8rem;
  margin-left: 0.35rem;
}

.row-actions-group {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.modal-meanings-btns {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.copy-corpus-modal {
  max-width: 560px;
}

.copy-modal-summary {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.copy-target-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  flex-wrap: wrap;
}

.copy-target-row .entry-edit-input {
  flex: 1 1 240px;
}

.copy-inline-create {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  padding: 0.55rem 0.65rem;
  border-radius: 6px;
  border: 1px dashed var(--border-subtle);
  background: var(--bg-surface);
}

.copy-inline-create .entry-edit-input {
  flex: 1;
}

.btn-inspect {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  transition: all 0.15s;
}

.btn-inspect:hover {
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
}

/* Empty State */
.empty-state {
  padding: 3rem 1.5rem;
  text-align: center;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 2.5rem;
  margin-bottom: 0.5rem;
  display: block;
}

.loading-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--border-subtle);
  border-top-color: var(--accent-gold);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem auto;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.btn-outline-sm {
  margin-top: 1rem;
  padding: 0.4rem 1rem;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  border-radius: 6px;
  font-size: 0.85rem;
}

.btn-outline-sm.btn-no-mt {
  margin-top: 0;
}

.btn-primary-sm {
  padding: 0.4rem 1rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
  background: var(--accent-gold);
  color: #ffffff;
  border: 1px solid var(--accent-gold);
}

.btn-primary-sm:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Modal / Drawer */
.detail-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(3, 25, 46, 0.4);
  backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.detail-modal-card {
  background: var(--bg-base);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  width: 100%;
  max-width: 680px;
  max-height: 90vh;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.25rem 1.5rem;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}

.modal-lemma-block {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.btn-modal-speak {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface-elevated);
  color: var(--accent-gold);
  padding: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.btn-modal-speak .speaker-icon {
  width: 18px;
  height: 18px;
}

.btn-modal-speak:hover {
  background: var(--accent-gold);
  color: #ffffff;
  border-color: var(--accent-gold);
  transform: scale(1.08);
}

.modal-native {
  font-size: 2rem;
  font-weight: 700;
  color: var(--text-primary);
}

.modal-translit {
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 1.3rem;
  color: var(--accent-gold);
}

.modal-close-btn {
  font-size: 1.25rem;
  color: var(--text-muted);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-close-btn:hover {
  background: var(--border-subtle);
  color: var(--text-primary);
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.modal-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.pos-badge-lg,
.lesson-badge-lg,
.box-badge-lg {
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 500;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

.gender-badge-lg {
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
}

.modal-meanings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.modal-meanings-head h4 {
  font-size: 1rem;
  margin: 0;
  color: var(--text-muted);
}

.entry-readonly-note {
  margin-top: 0.75rem;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.entry-edit-form {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}

.entry-edit-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.65rem;
}

.entry-edit-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.entry-edit-input {
  width: 100%;
  padding: 0.45rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-base);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 0.9rem;
}

.entry-edit-input:focus {
  outline: none;
  border-color: var(--accent-gold);
}

.entry-edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.meanings-list {
  list-style: none;
  padding-left: 0;
}

.meanings-list li {
  font-size: 1.15rem;
  color: var(--text-primary);
  margin-bottom: 0.35rem;
}

.def-notes {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-left: 0.4rem;
}

.modal-tags {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.75rem;
}

.tag-pill-lg {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 0.8rem;
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
}

.note-pill {
  display: inline-block;
  font-size: 0.72rem;
  color: var(--accent-gold);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 0.05rem 0.35rem;
  white-space: nowrap;
}

.modal-user-note {
  margin-top: 0.9rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-subtle);
}

.modal-note-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.4rem;
}

.modal-note-head h4 {
  font-size: 0.92rem;
  margin: 0;
  color: var(--text-muted);
}

.note-saved-badge {
  font-size: 0.8rem;
  color: #16a34a;
  font-weight: 600;
}

.explorer-note-textarea {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-base);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 0.92rem;
  line-height: 1.45;
  resize: vertical;
}

.explorer-note-textarea:focus {
  outline: none;
  border-color: var(--accent-gold);
}

.modal-note-actions {
  margin-top: 0.45rem;
  display: flex;
  justify-content: flex-end;
}

.modal-note-actions .btn-outline-sm {
  margin-top: 0;
}

.morphology-section {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1.25rem;
}

.morphology-section h4 {
  font-size: 1.05rem;
  margin-bottom: 0.85rem;
}

.paradigm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

.paradigm-table th,
.paradigm-table td {
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid var(--border-subtle);
}

.paradigm-table th {
  background: var(--bg-surface-elevated);
  font-weight: 600;
  text-align: left;
}

.translit-inline {
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 0.88rem;
  color: var(--text-muted);
  margin-left: 0.25rem;
}

.paradigm-rule-note {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-top: 0.75rem;
  font-style: italic;
}

.verb-stems-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.75rem;
}

.stem-card {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.stem-label {
  font-size: 0.75rem;
  color: var(--text-muted);
  text-transform: uppercase;
}

.stem-val {
  font-size: 1.15rem;
  font-weight: 600;
}

.interlinear-active .col-native,
.interlinear-active .modal-native,
.interlinear-active .paradigm-table td.script-deva,
.interlinear-active .stem-val {
  line-height: 2.35;
}

.ergative-notice {
  margin-top: 0.85rem;
  background: rgba(180, 83, 9, 0.1);
  border: 1px solid var(--accent-gold);
  border-radius: 6px;
  padding: 0.65rem 0.85rem;
  font-size: 0.88rem;
  color: var(--text-primary);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
}

.btn-primary {
  background: var(--accent-gold);
  color: #ffffff;
  padding: 0.65rem 1.25rem;
  border-radius: 6px;
  font-weight: 600;
  font-size: 0.95rem;
}

.btn-primary:hover {
  background: var(--accent-gold-hover);
}

.btn-outline {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 0.65rem 1.25rem;
  border-radius: 6px;
  font-weight: 500;
  font-size: 0.95rem;
}

.btn-outline:hover {
  background: var(--bg-surface);
}

/* Audit Modal */
.audit-modal {
  max-width: 720px;
}

.audit-progress-box {
  padding: 1.25rem 0;
}

.audit-progress-bar {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--bg-surface);
  overflow: hidden;
  border: 1px solid var(--border-subtle);
}

.audit-progress-fill {
  height: 100%;
  background: var(--accent-gold);
  transition: width 0.2s ease;
}

.audit-progress-text {
  margin-top: 0.65rem;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.audit-summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.audit-notice {
  padding: 0.6rem 0.85rem;
  margin-bottom: 0.9rem;
  border-radius: 6px;
  border: 1px solid var(--accent-gold);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.9rem;
}

.audit-clean {
  padding: 1rem;
  border-radius: 6px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
}

.audit-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  max-height: 52vh;
  overflow-y: auto;
}

.audit-item {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}

.audit-item-check {
  padding-top: 0.15rem;
}

.audit-warn-dot {
  color: var(--accent-gold);
  font-weight: 700;
}

.audit-item-body {
  flex: 1;
  min-width: 0;
}

.audit-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.45rem;
}

.audit-translit {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.audit-ext-link {
  margin-left: auto;
  font-size: 0.82rem;
  color: var(--accent-gold);
  text-decoration: none;
}

.audit-item-msg {
  font-size: 0.88rem;
  color: var(--text-secondary);
  margin-top: 0.2rem;
}

.audit-diff {
  margin-top: 0.35rem;
  font-size: 0.85rem;
  color: var(--text-primary);
}

.audit-readonly-hint {
  margin-top: 0.85rem;
  font-size: 0.84rem;
  color: var(--text-muted);
}

.upload-delta-label {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
}

.reviewer-banner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  border-radius: 8px;
  border: 1px solid var(--accent-gold);
  background: var(--bg-surface);
  font-size: 0.9rem;
}

.reviewer-banner-text {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  color: var(--text-primary);
}

.reviewer-banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.add-entry-modal {
  max-width: 720px;
}

.add-entry-form {
  gap: 0.75rem;
}

.add-lookup-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: flex-end;
}

.add-lookup-field {
  flex: 1 1 240px;
}

.add-lookup-btn {
  white-space: nowrap;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.add-error-banner {
  padding: 0.65rem 0.9rem;
  margin-bottom: 0.75rem;
  border-radius: 6px;
  border: 1px solid var(--btn-again);
  background: var(--bg-surface);
  color: var(--btn-again);
  font-size: 0.9rem;
}

.explorer-saved-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0.95rem;
  margin-bottom: 0.9rem;
  border-radius: 8px;
  border: 1px solid var(--accent-gold);
  background: var(--bg-surface-elevated);
  color: var(--text-primary);
  font-size: 0.9rem;
}

.mcgregor-box {
  padding: 0.75rem 0.9rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface-elevated);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mcgregor-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--text-primary);
}

.mcgregor-de-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.85rem;
}

.mcgregor-de-label {
  color: var(--text-muted);
  font-weight: 500;
}

.mcgregor-de-chip {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.84rem;
  transition: border-color 0.15s ease;
}

.mcgregor-de-chip:hover {
  border-color: var(--accent-gold);
}

.mcgregor-muted {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.mcgregor-results {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  max-height: 220px;
  overflow-y: auto;
}

.mcgregor-hit {
  text-align: left;
  width: 100%;
  padding: 0.55rem 0.7rem;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  transition: border-color 0.15s ease;
}

.mcgregor-hit:hover {
  border-color: var(--accent-gold);
}

.mcgregor-hit-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 0.9rem;
}

.mcgregor-etym {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.mcgregor-gram {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--accent-gold);
}

.mcgregor-hit-def {
  margin-top: 0.25rem;
  font-size: 0.84rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

@media (max-width: 768px) {
  .explorer-header {
    flex-direction: column;
    align-items: stretch;
  }
  .header-actions {
    flex-direction: column;
  }
  .btn-practice-selection,
  .btn-copy-tsv {
    width: 100%;
    text-align: center;
  }
  .col-translit,
  .col-origin,
  .col-select {
  width: 34px;
  text-align: center;
}

.col-select input[type="checkbox"] {
  cursor: pointer;
  width: 1rem;
  height: 1rem;
  accent-color: var(--accent-gold);
}

.col-num {
    display: none;
  }
}
</style>
