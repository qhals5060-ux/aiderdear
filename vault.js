import { MAX_FILE_SIZE } from './academy-domain.js';
import { MAX_VAULT_BYTES, MAX_VAULT_FILES, VAULT_ACCEPT } from './vault-store.js';

const mb = 1024 * 1024;
const normalize = (name) => name.normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '');
const sizeLabel = (bytes) => bytes < mb
  ? Math.max(1, Math.ceil(bytes / 1024)) + ' KB'
  : (bytes / mb).toFixed(1) + ' MB';
const dateLabel = (iso) => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 10).replaceAll('-', '.') : '—';
};

export function makeVault({ store, esc, icon, personalHeader, btn, toast, confirmDelete, render }) {
  let session = 0, files = null, query = '', error = '', busy = '';
  const mounted = () => document.querySelector(`[data-vault-session="${session}"]`);
  const redraw = () => { if (mounted()) render(); };
  const action = (name, label, style, attrs = '') =>
    btn(label, 'vault-' + name, style,
      `type="button" data-vault-action="${name}" ${attrs} ${busy ? 'disabled' : ''}`);
  const used = () => (files || []).reduce((sum, file) => sum + file.size, 0);
  function reset() {
    session++;
    files = null;
    query = error = busy = '';
  }

  async function load() {
    if (busy) return;
    const token = session;
    busy = '목록을 불러오는 중입니다.';
    error = '';
    redraw();
    try {
      const rows = await store.listVault();
      if (session === token) files = rows;
    } catch (e) {
      if (session === token) error = e.message || '목록을 불러오지 못했습니다.';
    } finally {
      if (session === token) {
        busy = '';
        redraw();
      }
    }
  }
  function enter() {
    if (!files && !error && !busy) return load();
  }

  function list() {
    if (!files) return '';
    const q = normalize(query);
    const rows = q ? files.filter((f) => normalize(f.name).includes(q)) : files;
    if (!rows.length) return `<div class="empty-state">${q ? '검색 결과가 없습니다.' : '보관한 파일이 없습니다.'}</div>`;
    return `<ul class="vault-list">${rows.map((file) => {
      const name = esc(file.name);
      const attrs = `data-file-id="${esc(file.id)}"`;
      return `<li>
        <div class="vault-name">${icon('file')}<strong dir="auto">${name}</strong></div>
        <div class="vault-meta"><time>${dateLabel(file.createdAt)}</time><span>${sizeLabel(file.size)}</span></div>
        <div class="vault-controls">
          ${action('download', '내려받기', 'secondary small', attrs + ` aria-label="${name} 내려받기"`)}
          ${action('delete', '삭제', 'ghost small', attrs + ` aria-label="${name} 삭제"`)}
        </div>
      </li>`;
    }).join('')}</ul>`;
  }

  function page() {
    const count = files ? `<span class="count">${files.length}개</span>` : '';
    const upload = action('upload', icon('plus') + '파일 올리기', 'primary', files ? '' : 'disabled');
    const bytes = used();
    return personalHeader('folder', upload) +
      `<section class="panel vault" data-vault-session="${session}" aria-label="강사 개인 파일">
        <input type="file" id="vault-input" accept="${esc(VAULT_ACCEPT)}" multiple hidden>
        <div class="vault-tools">
          <div class="vault-usage">
            <strong>나만 보기</strong>${count}
            ${files ? `<progress aria-label="사용 용량" value="${bytes}" max="${MAX_VAULT_BYTES}"></progress>
              <span>${bytes ? sizeLabel(bytes) : '0 MB'} / ${MAX_VAULT_BYTES / mb} MB</span>` : ''}
          </div>
          <div class="vault-controls">
            <input type="search" id="vault-search" value="${esc(query)}" aria-label="파일명 검색" placeholder="파일명 검색">
            ${action('refresh', '새로고침', 'secondary small')}
          </div>
        </div>
        <p class="vault-help">문서, 이미지, ZIP · 파일당 ${MAX_FILE_SIZE / mb} MB까지</p>
        ${busy ? `<p class="vault-status" role="status">${esc(busy)}</p>` : ''}
        ${error ? `<p class="vault-status" role="alert">${esc(error)}</p>` : ''}
        <div data-vault-files>${list()}</div>
      </section>`;
  }

  async function upload(filesToAdd) {
    if (!files || busy || !filesToAdd.length) return;
    if (files.length + filesToAdd.length > MAX_VAULT_FILES)
      return toast(`파일은 총 ${MAX_VAULT_FILES}개까지 보관할 수 있습니다.`, true);
    if (filesToAdd.some(f => f.size > MAX_FILE_SIZE || f.size === 0))
      return toast(`빈 파일은 제외하고 파일당 ${MAX_FILE_SIZE / mb} MB 이하로 선택해 주세요.`, true);
    if (used() + filesToAdd.reduce((sum, f) => sum + f.size, 0) > MAX_VAULT_BYTES)
      return toast(`보관함 용량 ${MAX_VAULT_BYTES / mb} MB를 초과합니다. 파일을 정리해 주세요.`, true);
    const token = session;
    error = '';
    let added = 0;
    try {
      for (const file of filesToAdd) {
        busy = `파일 올리는 중 (${added + 1}/${filesToAdd.length})`;
        redraw();
        const row = await store.addVaultFile(file);
        if (token !== session) return;
        files.unshift(row);
        query = '';
        added++;
      }
      if (mounted()) toast(`파일 ${added}개를 보관했습니다.`);
    } catch (e) {
      if (token === session) {
        const prior = added ? `${added}개를 보관했습니다. ` : '';
        error = prior + filesToAdd[added].name + ' — ' + (e.message || '파일을 올리지 못했습니다.');
      }
    } finally {
      if (token === session) {
        busy = '';
        redraw();
      }
    }
  }

  async function manage(file, remove) {
    if (busy) return;
    const token = session;
    busy = remove ? '파일을 삭제하는 중입니다.' : '파일을 내려받는 중입니다.';
    error = '';
    redraw();
    try {
      if (remove) {
        await store.removeVaultFile(file.id);
        if (session === token) files = files.filter((f) => f.id !== file.id);
      } else await store.downloadVaultFile(file.id);
    } catch (e) {
      if (token !== session) return;
      if (remove) throw e; // The shared confirmation dialog shows its own error.
      if (mounted()) toast(e.message || '파일을 내려받지 못했습니다.', true);
    } finally {
      if (session === token) {
        busy = '';
        redraw();
      }
    }
  }

  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-vault-action]');
    if (!el || el.disabled || !mounted() || busy) return;
    const type = el.dataset.vaultAction;
    if (type === 'refresh') return void load();
    if (type === 'upload') return mounted().querySelector('#vault-input').click();
    const file = files?.find((f) => f.id === el.dataset.fileId);
    if (!file) return;
    if (type === 'download') return void manage(file, false);
    if (type === 'delete') {
      const token = session;
      confirmDelete(`‘${file.name}’ 파일을`, async () => {
        if (token !== session || !mounted()) return { quiet: true };
        await manage(file, true);
        if (token === session) toast('파일을 삭제했습니다.');
        return { quiet: true };
      });
    }
  });
  document.addEventListener('change', (event) => {
    const input = event.target;
    if (input.id !== 'vault-input' || !mounted()?.contains(input)) return;
    const selected = Array.from(input.files);
    input.value = '';
    void upload(selected);
  });
  document.addEventListener('input', (event) => {
    const input = event.target;
    if (input.id !== 'vault-search' || !mounted()?.contains(input)) return;
    query = input.value;
    mounted().querySelector('[data-vault-files]').innerHTML = list();
  });
  return { page, enter, reset };
}
