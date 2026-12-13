'use strict';

const readerAccount = (() => {
 const config = window.readerAccountConfig;
 if (!config?.url || !config?.publishableKey || !window.supabase) return null;

 const api = window.supabase.createClient(config.url, config.publishableKey, {
  auth: { detectSessionInUrl: false, storageKey: 'pitsinos-reader-session' },
  global: { fetch: (input, init) => fetch(input, { ...init, referrerPolicy: 'no-referrer',
   keepalive: String(input).includes('/rpc/save_reader_progress') }) }
 });
 const columns = 'work_id,edition_id,location,section_fraction,revision,updated_at';
 let user = null, generation = 0, accountUI, shelfUI;
 let shelfRequest = 0;
 const channels = new Map();

 function state(session) {
  const next = session?.user?.id || null;
  if (next !== user) {
   generation++;
   for (const channel of channels.values()) clearTimeout(channel.timer);
   channels.clear();
   user = next;
   accountUI?.();
   shelfUI?.();
  }
 }
 api.auth.onAuthStateChange((_event, session) => setTimeout(() => state(session), 0));
 const initialized = api.auth.getSession().then(({data}) => state(data?.session)).catch(() => {});

 function channelFor(edition, id) {
  const key = JSON.stringify([edition, Number(id)]);
  if (!channels.has(key)) channels.set(key, {
   edition, id: Number(id), generation, revision: null, row: null
  });
  return channels.get(key);
 }

 function load(channel) {
  if (!channel.loading) channel.loading = api.from('reader_progress').select(columns)
   .eq('edition_id',channel.edition).eq('work_id',channel.id)
   .abortSignal(AbortSignal.timeout(4500)).maybeSingle().then(({data,error}) => {
    if (error) throw error;
    channel.row = data;
    channel.revision = data?.revision || null;
    return data;
   }).catch(error => {
    channel.loading = null;
    throw error;
   });
  return channel.loading;
 }

 async function send(channel) {
  clearTimeout(channel.timer);
  if (channel.sending || !channel.draft || channel.generation !== generation) return;
  channel.sending = true;
  const draft = channel.draft;
  try {
   await load(channel);
   if (channel.generation !== generation) return;
   const {data,error} = await api.rpc('save_reader_progress', {
    p_work_id: channel.id, p_edition_id: channel.edition, p_location: draft.location,
    p_fraction: draft.fraction, p_expected_revision: channel.revision
   });
   if (channel.generation !== generation) return;
   if (error || !data) throw error || Error('No response');
   channel.row = data.row;
   channel.revision = data.row?.revision || null;
   channel.loading = Promise.resolve(channel.row);
   if (!data.applied) {
    channel.draft = null;
    channel.conflicted = true;
    draft.status('Progress changed on another device. Open Continue Reading for the saved position.');
    return;
   }
   if (channel.draft === draft) {
    channel.draft = null;
    draft.status(draft.location ? 'Progress synced.' : 'Removed from Continue Reading.');
   }
  } catch {
   if (channel.generation !== generation) return;
   const pending = channel.draft;
   pending.status('Sync paused. We’ll try again when you’re online.');
   if (navigator.onLine) channel.timer = setTimeout(() => send(channel), 5000);
   return;
  } finally {
   channel.sending = false;
  }
  if (channel.draft) send(channel);
 }

 async function restore(edition,id) {
  await initialized;
  if (!user) return null;
  const channel = channelFor(edition,id);
  const row = await load(channel).catch(() => null);
  return channel.generation === generation ? row : null;
 }
 function savePosition(edition,id,location,fraction,status,intentional) {
  if (!user) return;
  const channel = channelFor(edition,id);
  if (channel.conflicted && !intentional) return;
  channel.conflicted = false;
  channel.draft = {location,fraction,status};
  status('Saving progress…');
  clearTimeout(channel.timer);
  channel.timer = setTimeout(() => send(channel), 650);
 }
 function flush() {
  for (const channel of channels.values()) if (channel.draft) send(channel);
 }
 addEventListener('online',flush);
 addEventListener('pagehide',flush);
 document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

 function mount(container, shelf, describe) {
  container.innerHTML = '<div class="line"><a href="'+root+'read/index.html">Continue Reading</a><button type="button" data-account>Sign in</button></div>'+
   '<dialog class="reader-account-dialog" aria-labelledby="reader-account-title">'+
   '<h2 id="reader-account-title">Sign in to the library</h2>'+
   '<form data-signin><label>Email address <input type="email" name="email" autocomplete="email" required maxlength="254"></label>'+
   '<label data-code hidden>Email code <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}"></label>'+
   '<div class="actions"><button data-submit>Send code</button><button type="button" data-reset hidden>Use a different email</button></div></form>'+
   '<div class="actions" data-session hidden><button type="button" data-signout>Sign out</button><button type="button" data-delete>Delete account</button></div>'+
   '<p role="status" data-message></p><a href="'+root+'read/privacy.html">Reader privacy</a>'+
   '<form method="dialog"><button>Close</button></form></dialog>';
  const get = name => container.querySelector('[data-'+name+']');
  const dialog = container.querySelector('dialog');
  const form = get('signin'), email = form.elements.email, code = form.elements.code;
  const message = get('message');
  function reset() {
   form.reset();
   email.readOnly = false;
   code.required = false;
   get('code').hidden = get('reset').hidden = true;
   get('submit').textContent = 'Send code';
   message.textContent = '';
  }
  accountUI = () => {
   get('account').textContent = user ? 'Reader account' : 'Sign in';
   container.querySelector('h2').textContent = user ? 'Reader account' : 'Sign in to the library';
   form.hidden = Boolean(user);
   get('session').hidden = !user;
   const guestResume = document.getElementById('last');
   if (guestResume) guestResume.hidden = Boolean(user);
   reset();
  };
  get('account').onclick = () => dialog.showModal();
  get('reset').onclick = () => { reset(); email.focus(); };
  form.onsubmit = async event => {
   event.preventDefault();
   get('submit').disabled = true;
   try {
    const address = email.value.trim();
    if (email.readOnly) {
     const {error,data} = await api.auth.verifyOtp({email:address,token:code.value,type:'email'});
     if (error || !data.session) throw error || Error('No session');
     state(data.session);
     dialog.close();
     if (!shelf) location.reload();
    } else {
     const {error} = await api.auth.signInWithOtp({email:address});
     if (error) throw error;
     email.readOnly = true;
     get('code').hidden = get('reset').hidden = false;
     code.required = true;
     get('submit').textContent = 'Sign in';
     message.textContent = 'Check your email for the sign-in code.';
     code.focus();
    }
   } catch {
    message.textContent = email.readOnly ? 'That code could not be verified. Try again or request a new code.' : 'We couldn’t send a code. Please try again shortly.';
   } finally {
    get('submit').disabled = false;
   }
  };
  async function signOut(deleting) {
   const button = get(deleting ? 'delete' : 'signout');
   button.disabled = true;
   try {
    if (deleting) {
     const {error} = await api.rpc('delete_reader_account');
     if (error) throw error;
     state(null);
     await api.auth.signOut({scope:'local'});
    } else {
     const {error} = await api.auth.signOut({scope:'local'});
     if (error) throw error;
     state(null);
    }
    dialog.close();
    if (!shelf) location.reload();
   } catch {
    message.textContent = deleting ? 'The account could not be deleted. Please try again.' : 'Sign-out failed. Please try again.';
   } finally {
    button.disabled = false;
   }
  }
  get('signout').onclick = () => signOut(false);
  get('delete').onclick = () => {
   if (confirm('Permanently delete your reader account and synced progress?')) signOut(true);
  };

  if (shelf) {
   shelfUI = async () => {
    const request = ++shelfRequest;
    const signedIn = user;
    shelf.hidden = !signedIn;
    shelf.replaceChildren();
    if (!signedIn) return;
    const heading = document.createElement('h2');
    heading.textContent = 'Continue Reading';
    const list = document.createElement('ul');
    const status = document.createElement('p');
    status.setAttribute('role','status');
    status.textContent = 'Loading saved books…';
    shelf.append(heading,status,list);
    let data = [], error;
    // PostgREST pages results. A shelf may include several editions of a work.
    for (let offset = 0; request === shelfRequest; offset += 100) {
     const result = await api.from('reader_progress').select(columns).not('location','is',null)
      .order('updated_at',{ascending:false}).order('work_id').order('edition_id').range(offset,offset+99);
     error = result.error;
     if (error) break;
     data.push(...result.data);
     if (result.data.length < 100) break;
    }
    if (request !== shelfRequest || signedIn !== user) return;
    status.textContent = error ? 'Saved books are temporarily unavailable.' : '';
    if (error) return;
    for (const row of data) {
     const item = describe(row);
     if (!item) continue;
     const li = document.createElement('li'), link = document.createElement('a'), remove = document.createElement('button');
     link.href = item.href;
     link.textContent = item.title;
     remove.type = 'button';
     remove.className = 'ghost';
     remove.textContent = 'Remove';
     remove.setAttribute('aria-label','Remove '+item.title+' from Continue Reading');
     remove.onclick = async () => {
      remove.disabled = true;
      const {data,error} = await api.rpc('save_reader_progress', {
       p_work_id:row.work_id,p_edition_id:row.edition_id,p_location:null,p_fraction:0,p_expected_revision:row.revision
      });
      if (request !== shelfRequest) return;
      if (error || !data?.applied) {
       remove.disabled = false;
       status.textContent = 'Couldn’t remove this entry. Refresh the shelf and try again.';
       return;
      }
      channels.delete(JSON.stringify([row.edition_id,row.work_id]));
      li.remove();
      if (!list.children.length) status.textContent = 'Your synced books will appear here.';
     };
     li.append(link,' ',remove);
     list.append(li);
    }
    if (!list.children.length) status.textContent = 'Your synced books will appear here.';
   };
   addEventListener('pageshow',event => { if (event.persisted) shelfUI(); });
   shelfUI();
  }
  accountUI();
 }
 return {mount,restore,savePosition,flush, get signedIn(){return Boolean(user);}, get identity(){return user;}};
})();
