/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
// #region details() — input form + tooltips
const details = () => ({
    id: 'Tdarr_Plugin_awk_sub_worker',
    Name: 'Subtitle sidecar worker - extract embedded text subs to sidecars and reimport them',
    Type: 'Subtitle',
    Operation: 'Transcode',
    Description: `Round-trips text subtitles between the container and media-server-style sidecar files so they can be reviewed/edited on disk (by hand or an
                external script).

                action=extract writes each embedded TEXT subtitle to a sidecar next to the video (native format: srt/ass/vtt) and, by default, removes those
                tracks from the file. A subtitle ffmpeg cannot read whole - text that is not UTF-8 - is neither written nor removed, and the log says so.
                A STYLED subtitle (ASS/SSA) in a file that has embedded fonts is exported as a bundle named
                .<video>.s<streamIndex>[.<title>][.<other flags>].<lang>[.<forced|sdh>].styled.mks - one Matroska holding the subtitle plus those fonts,
                which leave the video with it (they exist nowhere else, and Matroska is the only container that can carry both). The leading dot hides it
                from Plex/Jellyfin. Import restores the subtitle together with every font of it the video does not already hold (compared byte for byte),
                and deletes the bundle only once the video holds them all. An mp4 target cannot hold font attachments at all, so a bundle is left on disk
                until the file is mkv again.
                action=import muxes matching sidecars back into the file (restoring language, title, and disposition) and, by default, deletes the sidecar
                once it is safely embedded. Import never drops a subtitle - anything not already embedded is muxed in (a copy already present just becomes a
                duplicate, never a loss), except a sidecar ffmpeg cannot read whole - text in a legacy character set such as Windows-1252 - which is named in
                the log and left on disk until it is saved as UTF-8. It reads .srt/.ass/.ssa/.vtt sidecars; a .smi or .sub is named in the log but not
                imported (convert it to .srt).
                An SRT carries no title/language/disposition, so all of that is encoded in the filename:
                <video>.s<streamIndex>[.<title>][.<other flags>].<lang>[.<forced|sdh>].<ext> - the stream index keeps names unique, the title is reversibly
                encoded, and the language plus at most ONE server-documented flag sit last so Plex/Jellyfin/Emby auto-detect them (Plex accepts only one, and
                forced wins the slot because it drives automatic selection). Every other flag - commentary, descriptive, original, visual_impaired - rides
                AHEAD of the language, where media servers ignore it and this plugin still reads it, so nothing is lost and nothing confuses them.
                Import ALSO recognizes sidecars named the way those servers do, with no s<index> (e.g. <video>.en.forced.srt), anchored on the language
                token: the flag spellings foreign (= forced), cc and hi (= sdh) and default (ignored) are all understood, as is Emby's parenthesized
                description (<video>.English(Commentary).srt), which becomes the track title. A name of flags alone (<video>.sdh.srt) or spelling und
                (<video>.und.sdh.srt) imports as an undetermined-language track carrying those flags. hi is only read as hearing-impaired when a real
                language precedes it, so <video>.hi.srt stays Hindi and <video>.und.hi.srt is not read.
                Bitmap subtitles (PGS/VobSub/DVB) can't become text and are always left embedded and untouched.
                embedded_cc (off by default) turns EMBEDDED CLOSED CAPTIONS into a real subtitle. Those are not a track at all - they are caption data
                carried inside the video picture (EIA-608/708, standard on North American broadcast recordings), which is why no player lists them beside the
                subtitles. extract writes them to a sidecar, import turns them into an embedded track. Reading them decodes the video, so it happens only on a
                file a cheap check says has them, and the verdict is remembered so no later pass repeats it.
                Scope both actions with only_languages (comma-separated, e.g. eng,jpn; blank = all). deduplicate collapses identical-text sidecar copies on
                import, and its enabled_checkmedia mode also reads the video's own subtitle tracks - of every language, whatever only_languages says - to drop
                a duplicate or an empty one (see its tooltip).
                SETUP: add this plugin ONCE to the library's plugin stack. It declares no Stage, so Tdarr runs that same entry again after you accept a
                transcode, which is when import deletes the sidecars it embedded; a second copy would run in both stages too, each with its own settings. A
                Flow has no such pass (see remove_source). Runs standalone, or in the awk stack. Stack order: clean_and_remux first; video_clean /
                audio_clean / sub_worker in any order (sub_worker before video_clean when the video carries closed captions); stream_ordering last.
                Embedded closed captions are why this plugin goes before video_clean: re-encoding the video is the one thing that can destroy them. Extract
                with remove_source stops the file in a library that writes its output to another folder (folder-to-folder), since the sidecars would land
                beside the source, where the output never sees them.\n\nNo probe Tdarr runs can see four things every ffmpeg remux loses, so no log line
                names them: a Matroska track its author disabled comes back enabled, a nested chapter is dropped and a hidden one shown, an ordered edition
                loses its ordered flag and plays as a plain chapter list, and tags set at several Matroska levels with no level name collapse into one.`,
    Version: '3.999.156',
    Tags: 'pre-processing,post-processing,ffmpeg,subtitle only,configurable',
    Inputs: [
        {
            name: 'action',
            type: 'string',
            defaultValue: 'import',
            inputUI: {
                type: 'dropdown',
                options: ['import', 'extract'] },
            tooltip: `Which direction to run. Either way remove_source decides whether the source copy is deleted once the content is confirmed at the
                other end - it defaults to on, so by default a subtitle MOVES rather than being copied. Either way a file holding a subtitle track ffmpeg
                names no codec for (a WebVTT track mkvmerge wrote) stops with a line naming it when the pass has something to write, since ffmpeg cannot
                copy that track; a pass with nothing to write leaves the file alone. On an mp4, m4v or mov file the record an import keeps, and the
                caption-read verdict embedded_cc keeps, stay on the file for good, and keeping them makes every later remux write the file's tags as
                QuickTime metadata keys, which taggers and Apple players cannot read, and drop the cover art of an mp4 or m4v; Matroska keeps both.
                \\n=====
                \\nActions
                \\n=====
                \\nextract: pull embedded text subtitles out of the video into sidecar files beside it.
                \\nimport: mux sidecar files sitting beside the video back into it. A sidecar ffmpeg cannot read whole (a legacy character set such as
                Windows-1252) stays on disk with a line saying so; save it as UTF-8 to import it. So does one it cannot read at all - an empty .srt or
                .ass, or an srt whose cues have no numbers - while the others still go in. So does a sidecar whose cues are the first ones of the track
                it was extracted from, still in the file, ending over 1 s early - what an extract cut short leaves, or an edit that trimmed the end; give
                it a title of its own to import it. A sidecar it imported that something later removed from the file - clean_and_remux's language_sub
                or remove_sub_sdh, say - is not imported again, and stays on disk; rename it to bring it back.
                Matching only_languages to language_sub skips that one wasted import. While deduplicate compares text, a sidecar whose cues are an embedded
                track's, every one moved by the same amount of at most 0.1 s - what converting an mp4 to mkv does to a sidecar extracted with
                remove_source=false - counts as that track: it is not imported and stays on disk, so a sidecar you re-timed by less than 0.1 s is not
                imported either. The one exception is a sidecar this plugin imported and nothing changed since, whose cues all sit exactly the delay the
                file's audio starts with from the track's - the 5 to 21 ms ffmpeg 8 reads in a Matroska file whose audio an older ffmpeg encoded: that is the
                track's own text, and remove_source deletes it.`,
        },
        {
            name: 'only_languages',
            type: 'string',
            defaultValue: '',
            inputUI: { type: 'text' },
            tooltip: `Limit both actions to these languages, comma-separated. Blank (default) acts on every language. deduplicate=enabled_checkmedia's check
                of the video's own subtitle tracks reads every language, whatever this says.
                \\nOne form is enough - en, eng, or English all match the same language, region variants like en-US included.
                \\nExample:\\neng,fra`,
        },
        {
            name: 'deduplicate',
            type: 'string',
            defaultValue: 'enabled_only_sidecar',
            inputUI: {
                type: 'dropdown',
                options: ['enabled_only_sidecar', 'enabled_checkmedia', 'disabled']
            },
            tooltip: `What counts as a copy of a subtitle you already have. The TEXT decides, and it is compared ignoring the things ffmpeg rewrites on a round trip (line endings, a BOM, cue numbering), so a downloaded subtitle still matches its embedded copy - two
                commentaries, or a real forced track beside a full one, are different text and both survive.
                \\n=====
                \\nActions
                \\n=====
                \\nenabled_only_sidecar (default) - compare the SIDECARS only. On import an identical-text group becomes a single track carrying their
                combined flags (a plain + SDH pair imports once, tagged SDH) and the first of their titles that keeps every role their names give (English
                SDH over English; copies no one title covers, such as English SDH and English Forced, go in as separate tracks), and a sidecar whose text is
                already embedded is skipped instead of added a second time - a styled-subtitle bundle once the video also holds every font it carries. Nothing
                is removed from the video.
                \\nenabled_checkmedia - also read the video's own subtitle tracks, in both actions. That catches two problems the sidecars alone cannot
                show: a subtitle the video carries twice (the first copy survives and inherits the others' flags and language, and the first title that keeps
                every role their names give - English SDH over English - so no tagging is lost; copies no one title covers, such as English SDH and English
                Forced, all stay), and a track holding no text at all, which a player still lists. This is the only setting that deletes a subtitle you did
                not ask to extract, and it costs one extra read of the file.
                \\ndisabled - mux every sidecar as its own track, identical-text copies included, so you may end up with duplicate subtitles.
                \\nDeleting the sidecar FILES afterwards is remove_source's decision whatever this is set to, and it removes every member of a collapsed
                group rather than only the one that was muxed. Embedded closed captions are not subtitle tracks and are never seen here; once embedded_cc
                has turned them into a sidecar or a track they are ordinary subtitles and deduplicate like any other.`,
        },
        {
            name: 'embedded_cc',
            type: 'string',
            defaultValue: 'disabled',
            inputUI: {
                type: 'dropdown',
                options: ['disabled', 'enabled']
            },
            tooltip: `Turn EMBEDDED CLOSED CAPTIONS into real subtitles. These are not a subtitle track - they are caption data carried inside the video
                picture itself (EIA-608/708, standard on North American broadcast recordings), which is why no player lists them alongside the subtitles and
                why re-encoding the video can destroy them.
                \\n=====
                \\nActions
                \\n=====
                \\ndisabled (default): leave them alone.
                \\nenabled: read the captions out and hand them to action - extract writes sidecars beside the video, import turns them into embedded
                subtitle tracks (over two passes where the node writes the library directly, one to read and one to mux). Both caption fields are read, and
                each one that carries text becomes its own subtitle; the second field's (CC3, often a second language) is titled CC3. The read pass leaves
                the captions in hidden sidecars beside the video, which - like any imported sidecar - only this plugin's post-processing pass deletes (see
                remove_source). Either way they arrive tagged undetermined language and flagged SDH, because CEA-608 carries no language of its own and
                anything else would be a guess. With clean_and_remux's language_sub set, also set its language_fill (or list und), or its next pass stops -
                language_fill gives both caption tracks the same language, though CC3 is usually a second one; its remove_sub_sdh removes these captions like
                any SDH subtitle.
                \\nCost: reading captions DECODES the video, once per caption field (each roughly 3x faster than playback on 4K), so it is far more expensive
                than an ordinary subtitle extract, which only copies. It is paid only on a file a cheap up-front check says has captions: once per caption
                field, since the verdict is remembered in the file, and again only when a read must be repeated - the video changed since, an earlier pass
                was interrupted, or the container cannot store the verdict.
                \\nExpect less than a dedicated tool: ffmpeg's caption reader can come up empty on a file that genuinely has them (reported, never passed
                off as success), styling such as italics and colour is dropped, two caption services sharing one field (CC1 and CC2 at once) come out mixed
                in one subtitle, a CEA-708 service is never read (no ffmpeg reader can extract one), and roll-up captions repeat each line across three cues,
                which is what roll-up is rather than a fault.
                \\nRemoving the captions from the video is remove_source's decision, as for any other subtitle, and waits until both fields have been read,
                reading a field first where it can - one never read, or one with no sidecar on a container that cannot record its reads (anything but mkv or
                mp4-family) - at one more decode. Keep both caption sidecars until then: one deleted after its field was read is not always read again before
                the removal. It removes ALL caption data in the video, a CEA-708 service included. It needs either a compatible source (H.264 whose keyframes
                are all IDR frames, not HDR, not Dolby Vision) or a later re-encode by video_clean, which picks the request up automatically.`,
        },
        {
            name: 'remove_source',
            type: 'boolean',
            defaultValue: true,
            inputUI: {
                type: 'dropdown',
                options: ['true', 'false']
            },
            tooltip: `Remove the source copy once the content is confirmed at the destination. One setting for both directions because it is one intention:
                on, a subtitle MOVES; off, it is copied and you keep both.
                \\n=====
                \\nActions
                \\n=====
                \\ntrue (default) on EXTRACT - remove each text subtitle from the video, but only after its sidecar is confirmed written, so a failed write
                costs you nothing but the extraction. A subtitle ffmpeg cannot read whole (text that is not UTF-8) is not extracted and stays in the video.
                For embedded closed captions this also strips the caption data out of the video bitstream - see embedded_cc. In a library that writes its
                output to another folder (folder-to-folder) it stops the file instead: the sidecars would land beside the source, which the output never
                sees - set false there.
                \\ntrue (default) on IMPORT - delete each sidecar once its text is confirmed to be one of the embedded subtitles. A sidecar the import could
                only store in part is kept, and the log says what was dropped: cues that did not make it into the file, a WebVTT's positioning, styling or
                voice tags, or an ASS/SSA - or an srt's font and {\\an8} overrides, or the timing of cues that overlap - going into an mp4. So is a sidecar
                whose name the import does not apply (under method_import_metadata=embedded, or beside the sidecar the track takes its name from) and that gives
                a language, a role or - outside mp4, m4v and mov - a title no track holding its text has: it is the only record of it, until you rename or
                delete it. So is a hidden closed-caption sidecar (embedded_cc) whose text is already in the file, until the captions are removed from the
                video: it is the record that stops them being read out of the video again. A sidecar that keeps a name the import does not apply from
                speaking stays beside that name too - the one the track takes its name from, and where the name's own track was removed every other sidecar
                of its text - since alone the name could retag a track under method_import_metadata=sidecar; where an earlier run listed one of them for
                deletion, or any sidecar kept for what its name gives, one lossless copy of the video takes it off the list.
                \\nfalse - keep both copies: no extracted subtitle leaves the video, and no sidecar is deleted on import. deduplicate=enabled_checkmedia still
                removes a duplicate or empty subtitle track from the video whatever this says.
                \\nWhen import deletes: add this plugin to the stack ONCE. It declares no Stage, so Tdarr runs that same entry again after you accept the
                transcode, and that pass deletes the sidecars the job embedded - deleting sooner would destroy the sidecars of a run you then reject. A second
                copy of the plugin would run in both stages too, each with its own settings. A sidecar whose text the library file already held is deleted
                by a pass that reads the library file: the job's first, or a later run of the file (Tdarr never requeues an accepted file by itself) - so a
                step after this one that drops that subtitle leaves its text nowhere; put subtitle filters (clean_and_remux) ahead of sub_worker. A Flow
                has no post-processing pass, so there a sidecar stays on disk until a later run finds its text in the library file before any step has
                written an output.
                \\nStyled ASS/SSA depend on fonts embedded in the video, so extract exports them as a .mks bundle holding the subtitle and those fonts
                together, and removes the fonts along with it. That is what keeps the styling intact for a later reimport. A styled subtitle with no text
                in it is never bundled, since a bundle of it cannot be read back: true removes it as an empty track. Its fonts then leave only in a bundle
                another styled subtitle makes; with no styled subtitle left to use them, clean_and_remux removes them as orphaned on its next run, as it
                does after enabled_checkmedia removes an empty track.
                \\nOn a node that cannot see the library folder, both a sidecar's arrival and its deletion work differently - see method_unmapped.`,
        },
        {
            name: 'method_import_metadata',
            type: 'string',
            defaultValue: 'embedded',
            inputUI: {
                type: 'dropdown',
                options: ['embedded', 'sidecar']
            },
            tooltip: `Who wins when a sidecar's TEXT is already one of the embedded tracks but its language, title or flags disagree. Reachable only while
                deduplicate is comparing text (either enabled value); a sidecar muxed as a NEW track always takes its metadata from its filename, since
                nothing else describes it.
                \\n=====
                \\nActions
                \\n=====
                \\nembedded (default) - leave the track as it is and report the difference. The safe choice with an older sidecar name: a name written
                before a flag existed carries no token for it, and applying it would strip that flag off a track that has it.
                \\nsidecar - the filename wins, so renaming a sidecar retunes the track already in the file - language, title and flags, including clearing
                flags you took out of the name, except a flag whose role the title the track keeps names. A name with no title or no language keeps the
                track's own, so a name can set or change either but never erase it. Use it when you renamed a sidecar deliberately; it costs one remux of
                the file.`,
        },
        {
            name: 'method_unmapped',
            type: 'string',
            defaultValue: 'error',
            inputUI: {
                type: 'dropdown',
                options: ['error', 'mount', 'text_file']
            },
            tooltip: `What to do on an UNMAPPED node - one handed a local copy of the video that never sees the library folder itself. Ignored entirely on a
                normal (mapped) node, where all of this just works.
                \\nEXTRACT already works on any node: a mapped node writes the sidecar straight into the library, an unmapped one extracts it locally and
                uploads it through Tdarr's file API. IMPORT is the problem, because finding sidecars means listing a directory and that API cannot list one.
                This setting is the answer to that.
                \\n=====
                \\nActions
                \\n=====
                \\nerror (default) - fail the file and say why, so nothing is skipped silently. Run import on a node that can see the library.
                \\nmount - reach the library directly. The node's own path is tried first, so a container bind-mounting the library at the server's own path
                (e.g. /media) needs nothing more. Otherwise set this node's Node Tag field, on the server's node options page, to a "key=value" entry - key
                being one or more whole leading folders of the server's path, value being where THIS node sees that same folder. Windows and macOS nodes need
                one, because the server's path cannot exist locally. Tdarr keeps its own tags in that field too, so add yours alongside them rather than
                replacing them. Extract writes directly in this mode as well, skipping the upload API. A mount that is READ-ONLY from this node still works:
                everything is read through it, while sidecars are placed through the upload API and deletion waits for the server, as if there were no mount.
                \\nExample: server library /media/Shows, mounted on this Windows node as M:\\Shows
                \\nmedia=M:
                \\nExample: an unRAID server's library /mnt/user/media, mounted on this Windows node as M:
                \\nmnt/user/media=M:
                \\ntext_file - read "<video>.subtitles.txt" beside the video: one filename per line, lines starting with "# " (a # then a space) ignored.
                Extract seeds the list with what it wrote; after that it is yours to maintain, which is how a subtitle you OCR'd from an exported image sub
                gets imported. Each name must still follow the sidecar naming convention, since that is where its language, title and flags come from. A
                mapped node that renames a listed sidecar to the track's current name (remove_source on extract, after a retitle or a new flag) leaves the
                list alone - change that line.
                \\nDELETING a sidecar (remove_source on import) is separate again: an unmapped node cannot delete a library file at all, since Tdarr's API
                offers upload and download but not delete. The pass Tdarr runs after you accept the transcode does it server-side instead (see remove_source).
                \\nOne case costs an extra pass: on an unmapped node with no mount it can write to, when every sidecar is ALREADY embedded there is nothing
                to mux - so no transcode, no acceptance, and no post-processing run in which to delete anything. remove_source then forces a lossless -c
                copy of the video purely to reach that stage. It is a full read and write to remove a few kB of text, but it is the only route and it
                happens at most ONCE per file. A Flow has no such stage, so there the copy deletes nothing and the sidecars stay on disk.`,
        },
    ],
});
// #endregion

// #region SHARED helpers (1 section: language matching)
// ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker]: language matching =====
// Normalize any language identifier to a stable comparison key so en / eng / EN / English / en-US - and ISO 639-2/B vs /T (fre vs fra) - all compare
// equal. Node ships full ICU, so no table or module is needed. This section sits at MODULE scope rather than inside plugin(): every symbol in it is a
// pure const closure, which is what the top-level rule allows, and langNameIndex's memo is only worth keeping if it outlives a single plugin() call.
// -=-=-= shortLang  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
// Short language code: strip any region/variant suffix so 'en-US', 'en_US', 'en.US' all compare as 'en'. `[\s\S]*` rather than `.*` because `.` cannot
// cross a line terminator and `$` without /m only matches true end-of-input (JS, unlike Perl/Python, will NOT match before a trailing newline) - so on a
// run of separators followed by an interior \r, \n, U+2028 or U+2029 the engine retries from every separator, runs the star to the terminator, and gives
// a character back at a time against a `$` it can never reach: O(n^2) with no possible match, so no early exit. A container language tag is unbounded
// metadata that reaches here uncapped on every language read, and ffprobe hands a 60,000-character Matroska Language element through verbatim - measured
// 20.1 s of blocked worker for one such file, 0.9 s -> 0.9 ms with this form. Same defect and reasoning as cleanStreamTitle's quote strip. It also folds
// a tag ENDING in a newline ('en-US\n' -> 'en'), which the `.*` form silently left unfolded.
const shortLang = (l) => l.replace(/[-_.][\s\S]*$/, '');
// -=-=-= langNameIndex  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
// Reverse map English language NAME -> code, probed out of Intl.DisplayNames and memoised. Consulted ONLY for a token of 4+ characters, so an ordinary
// 2- or 3-letter code (en, eng) never touches it and pays nothing. Built in TWO TIERS because the tiers cost wildly different amounts: the 676 two-letter
// codes take ~1.6 ms and already answer almost every spelled-out name a user types, while the 17,576 three-letter codes take ~170-190 ms - roughly 100x
// more - and are needed only for a language with NO two-letter form (cantonese -> yue, cebuano -> ceb, hawaiian -> haw). So the cheap tier is built first
// and the expensive one only when a name misses it. The two-letter entries are then overlaid ON TOP of the three-letter ones, which is what keeps a
// language that HAS a two-letter code winning its own name (english -> en, never eng) and langKey's fold unchanged. Measured on Tdarr's own bundled
// runtime and proven exhaustively rather than sampled: both build orders yield 636 keys with 0 differing values across every key, junk tokens included.
// Null-prototype so a tag spelling an Object.prototype member ('constructor') misses the map instead of resolving inherited junk. Do NOT collapse this
// back to a single pass: the whole point is that a file whose language tag is spelled out pays ~1.6 ms rather than ~180.
const langNameIndex = (() => {
    let two = null; let all = null;
    const probe = (three) => {
        const idx = Object.create(null);
        const dn = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
        const add = (code) => { const name = dn.of(code); if (name) idx[name.toLowerCase()] = code; };
        const A = 'a'.charCodeAt(0); const Z = 'z'.charCodeAt(0);   // every code is lowercase a-z
        for (let a = A; a <= Z; a++) for (let b = A; b <= Z; b++) {
            if (!three) { add(String.fromCharCode(a, b)); continue; }
            for (let c = A; c <= Z; c++) add(String.fromCharCode(a, b, c));
        }
        return idx;
    };
    return (name) => {
        if (!two) two = probe(false);
        if (two[name] !== undefined) return two[name];
        if (!all) all = Object.assign(probe(true), two);   // two-letter overlaid LAST, so english -> en rather than eng
        return all[name];
    };
})();
// -=-=-= langKey  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
// Comparison key for a language token: lowercase/trim, strip any region/variant via shortLang, map a spelled-out English name to its code, then fold
// code variants with Intl.getCanonicalLocales (eng->en, fre/fra->fr) and strip again: ICU's legacy aliases ADD a subtag to a few codes (sh/hbs -> sr-Latn,
// cnr -> sr-ME, prs -> fa-AF), which would otherwise key apart from every other spelling of the language. Undetermined / non-language tokens (und, mul,
// zxx, mis, reserved qaa-qtz) and anything unrecognised pass through unchanged, so they only ever match themselves.
const langKey = (x) => {
    let s = shortLang(String(x || '').trim().toLowerCase());
    if (!s) return '';
    if (s.length >= 4) { const code = langNameIndex(s); if (code) s = code; }   // spelled-out English name -> its code
    try { return shortLang(String(Intl.getCanonicalLocales(s)[0] || s).toLowerCase()); } catch (e) { return s; }
};
// -=-=-= langMatchKey  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
// The key a user's language LIST is matched on, list side and track side alike: langKey plus the one macrolanguage fold ICU does not make. ICU keeps
// Norwegian Bokmål (nb, nob) and Nynorsk (nn, nno) apart from Norwegian (no, nor) - measured on Tdarr's bundled Node 24.22.1, ICU 78.3 - so a list naming
// Norwegian would miss both, and nb-NO is the common streaming tag. List matching only: a tag WRITTEN, and one track compared with another (dedup, the
// one-downmix-per-language sets, sidecar identity, language counts), stay on langKey and keep the two written standards apart - folded into langKey,
// tag_language rewrote nob and nno to nor on an mkv -> mp4 conversion (measured).
const langMatchKey = (x) => { const k = langKey(x); return (k === 'nb' || k === 'nn') ? 'no' : k; };
// ===== END SHARED: language matching =====
// #endregion

const plugin = (file, librarySettings, inputs, otherArguments) => {
    const lib = require('../methods/lib')(); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
    const { spawnSync } = require('child_process'); const os = require('os');
    // eslint-disable-next-line no-param-reassign
    inputs = lib.loadDefaultValues(inputs, details);

    // Tdarr's classic-plugin consumer (Tdarr_Node/srcug/node/workers/transcodeSettings/settingsPlugin.js) reads only processFile, preset, container,
    // ffmpegMode, handbrakeMode, infoLog, error and reason - reQueueAfter is NOT among them, in any of the five plugins. It is plugin-creator TEMPLATE
    // residue: its one occurrence in the whole install is inside the scaffold string pluginCreatorMethods.js writes out, so setting it does nothing at all.
    // Don't re-add it. Re-running the stack until every plugin skips is the flow's own loop, not something a plugin requests - which is why this plugin's
    // confirm-and-delete second pass arrives without it.
    const response = {
        processFile: false,
        preset: '',
        handBrakeMode: false,
        container: `.${file.container}`,
        FFmpegMode: true,
        infoLog: '',
    };
    // =====================================================================
    // SHARED CODE — duplicated verbatim because Tdarr loads each plugin as one self-contained file. Split into labeled sections; each is
    // byte-identical across the plugins named in its header, and a plugin carries only the sections it uses. The section LABEL is the anchor
    // (order is free). Verify any edit with awk-shared-block-check. User-tunable tables (dispositionTypes, codecInfo) lead their section.
    // =====================================================================

    // #region SHARED helpers (22 sections: file-failure helpers … ffmpeg metadata escaping)
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: file-failure helpers =====
    // -=-=-= AwkFailFile / failFile / failUnexpected [all five] =-=-=-
    // Fail the whole file (Tdarr's error queue) carrying the full infoLog: a returned processFile:false is Tdarr's "no work / skip" signal, NOT a failure -
    // only a throw errors the file. A raw throw discards the returned response, so failFile rides the accumulated infoLog along as the Error message,
    // with a leading \n so the log starts on its own line instead of glued onto Tdarr's "...Plugin error! Error:" wrapper. The dedicated AwkFailFile type
    // lets the body's outer catch (failUnexpected) tell a DELIBERATE failure (rethrow unchanged) from an unexpected bug (annotate + wrap, still fail w/ log).
    class AwkFailFile extends Error {}
    const failFile = (msg) => {
        response.infoLog += `☒${msg}\n`;
        throw new AwkFailFile(`\n${response.infoLog}`);
    };
    const failUnexpected = (err) => {
        if (err instanceof AwkFailFile) throw err;
        response.infoLog += `☒Unexpected error: ${err && err.message ? err.message : err}\n`;
        throw new AwkFailFile(`\n${response.infoLog}`);
    };
    // -=-=-= skip [all five] =-=-=-
    // The OTHER terminal: a benign skip means there is nothing for this plugin to do - the file is left untouched and the flow moves on. Every call site
    // keeps its own `return`, so a skip still reads as a terminal where it stands.
    const skip = (msg) => { response.infoLog += msg; response.processFile = false; return response; };
    // -=-=-= ddValue (+ checkDropdowns) [all five] =-=-=-
    // Every dropdown is read through ddValue - case- and whitespace-folded, only an ABSENT value (undefined/null/'') taking the input's default - so
    // the value checkDropdowns validates is the value each use site compares, and a hand-edited 'Enabled' reads the same in all five plugins (Tdarr
    // trims a saved value but does not fold its case). A non-string falsy value is not absent: Tdarr hands a saved boolean false to an input that has
    // since become a dropdown unchanged, and it must stop the file as invalid rather than quietly read as the default. checkDropdowns stops the file on
    // the first value outside its option set, naming the input and the offending value.
    const ddValue = (v, dflt) => String(v === undefined || v === null || v === '' ? dflt : v).toLowerCase().trim();
    const checkDropdowns = (checks) => {
        for (const [name, value, opts] of checks)
            if (!opts.includes(value)) failFile(`[${name}=${logSafe(value)}] invalid value, check your settings`);
    };
    // ===== END SHARED: file-failure helpers =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: stream codec type =====
    // -=-=-= codecTypeOf [all five] =-=-=-
    // The stream's kind - video / audio / subtitle / attachment / data - normalised once; the single most repeated test in the suite. jellyfin-ffprobe emits
    // a fixed lowercase enum, so trim+lowercase are pure defensiveness - but one definition keeps every site defensive the SAME way, where per-site
    // spellings could classify the same stream differently. Optional-chained, so a nullish stream reads as "no type" rather than throwing.
    const codecTypeOf = (s) => (s?.codec_type || '').trim().toLowerCase();
    // -=-=-= codecNameOf [all five] =-=-=-
    // The stream's codec NAME, normalised the one way - jellyfin-ffprobe emits a fixed lowercase token, so trim+lowercase are pure defensiveness, but one
    // definition keeps every site defensive the SAME way (a padded 'prores ' can't classify differently at two sites). Mirrors codecTypeOf; optional-chained.
    const codecNameOf = (s) => (s?.codec_name || '').trim().toLowerCase();
    // -=-=-= isMvcDependentView [all five] =-=-=-
    // The MVC dependent (second) view of a 3D AVCHD or Blu-ray stream, stream type 0x20: the demuxer labels it h264, so no table keyed by codec can name it
    // without stopping every H.264 file, and reads it with no width. ffprobe 8.1.2 tags it HDMV under the registration a Blu-ray or AVCHD file carries and
    // 0x20 without one (its tag string starts with a space, hence the number); an H.264 PID that carries no packet reads 0x1b. A DVB-mode copy keeps none of
    // its packets (the demuxer flags none a keyframe), and every other container measured refuses it at the header (exit 234: .m2ts, mkv, mp4, mov, avi,
    // asf, flv, mxf, wtv, webm, 3gp, ogv, nut, MPEG-PS, raw H.264) - jellyfin-ffmpeg 8.1.2 on three real 3D camcorder .MTS (2026-12-05; the whole list on
    // one, 2026-12-06), and the DVB-mode loss again on one with its registration descriptors removed.
    const isMvcDependentView = (s) => codecTypeOf(s) === 'video' && codecNameOf(s) === 'h264' && !(Number(s.width) > 0)
        && (s.codec_tag_string === 'HDMV' || Number(s.codec_tag) === 0x20);
    // ===== END SHARED: stream codec type =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: case-insensitive tag lookup =====
    // -=-=-= getTagCI  [all five] =-=-=-
    // Look up a tag value case-insensitively on BOTH sides - matroska UPPER-CASES tag keys on write, so a plugin reading its sibling's awk_*
    // marker gets an uppercased key back, and the lookup name is folded too so a mixed-case name still matches. Returns the value as a string ('' if
    // absent); callers trim/decode as needed. One source so the five plugins that read each other's markers can't drift on the lookup convention. An exact-case
    // key wins over another case of it: ffprobe never gives one name twice, but a stand-in view sets 'title' beside a source's 'TITLE'.
    const getTagCI = (tags, name) => {
        const want = String(name).toLowerCase();
        const keys = Object.keys(tags || {});
        const hit = keys.includes(String(name)) ? String(name) : keys.find((k) => k.toLowerCase() === want);
        return hit === undefined ? '' : String(tags[hit] ?? '');
    };
    // ===== END SHARED: case-insensitive tag lookup =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: role/disposition classifiers =====
    // -=-=-= dispositionTypes [all five] =-=-=-
    // Keyed by the real ffmpeg disposition flag; each entry declares the valid stream types, the title keywords that also indicate the role (each keyword
    // lives on ONE flag PER STREAM TYPE - hasDisposition scopes by entry.streams - so title->flag promotion stays unambiguous; descriptive/descriptions/dvs
    // deliberately appear on both the audio and subtitle entries), and the canonical title string (tag, null when never written). The single table every
    // classifier, sort key, summary token and title tagger reads, so the lists can never drift; isCoverArt alone reads its three cover-art flags raw (see
    // there). The roles also carry the words European releases title such tracks with, unflagged: commentary, audio description and SDH in German, French,
    // Spanish, Portuguese, Italian, Dutch, Polish and the Nordic languages; forced in all of those but the Nordic ones, which have no standard forced label;
    // dub in all but German, Dutch and Finnish; original in German, French, Italian, Dutch and Polish (Polish in either word order), and in Spanish and
    // Portuguese through the bare 'original'. Plurals, inflected forms and the one-word compounds release labels use (Kommentare, forçados, kuulovammaisille,
    // Audiokommentar) are included - compounds have no end, so these are the standard labels, not every word. Each is a whole-token match, so only a word
    // that means nothing else in a track title belongs here: VO, OV and UT stay out, and French, Italian, Dutch and Polish carry 'original' as the phrase,
    // since their lone word also names an original soundtrack (bande originale, oryginalna ścieżka dźwiękowa). Every one is pinned by the harness.
    const dispositionTypes = {
        comment:          { streams:['audio','subtitle'],         keywords: ['commentary', 'kommentar', 'commentaire', 'comentario', 'comentário', 'commento',
                                'commentaar', 'komentarz', 'kommentaari', 'kommentare', 'kommentarer', 'audiokommentar', 'regiekommentar',
                                'commentaires', 'audiocommentaire', 'comentarios', 'comentários', 'commenti', 'audiocommentaar', 'commentaren',
                                'komentarze'],                                                                                  tag: 'Commentary'  },
        visual_impaired:  { streams:['audio'],                    keywords: ['descriptive','descriptions','dvs','audio description','described video',
                                'visually impaired','visual impaired', 'audiodeskription', 'hörfilm', 'audiodescription', 'audiodescripción',
                                'audiodescrição', 'audiodescrizione', 'audiodescriptie', 'audiodeskrypcja', 'syntolkning', 'synstolkning', 'synstolking',
                                'kuvailutulkkaus', 'audio described'],                                                          tag: 'Descriptive' },
        descriptions:     { streams:['subtitle'],                 keywords: ['descriptive','descriptions','dvs'],                      tag: 'Descriptive' },
        hearing_impaired: { streams:['subtitle'],                 keywords: ['sdh','hearing impaired','hard of hearing','hoh','deaf', 'malentendants',
                                'hörgeschädigte', 'gehörlose', 'sordos', 'non udenti', 'slechthorenden', 'surdos', 'niesłyszących',
                                'hörselskadade', 'hørehæmmede', 'hørselshemmede', 'kuulovammaiset', 'kuulovammaisille'],        tag: 'SDH'         },
        captions:         { streams:['subtitle'],                 keywords: ['caption','captions','cc'],                               tag: 'SDH'         },
        lyrics:           { streams:['subtitle'],                 keywords: ['songs','lyrics'],                                        tag: 'Lyrics'      },
        forced:           { streams:['subtitle'],                 keywords: ['forced','foreign', 'forcé', 'forcés', 'forzados', 'erzwungen', 'forçadas',
                                'forçada', 'forçados', 'forzati', 'geforceerd', 'geforceerde', 'wymuszone', 'wymuszony'],       tag: 'Forced'      },
        dub:              { streams:['audio'],                    keywords: ['dub','dubbed', 'dubbing', 'doublage', 'doblaje', 'doblado', 'dublado', 'dublagem',
                                'doppiaggio', 'doppiato', 'dubbad', 'dubbet'],                                                  tag: 'Dub'         },
        original:         { streams:['audio'],                    keywords: ['original', 'originalton', 'o-ton', 'originalfassung', 'version originale',
                                'versione originale', 'originele versie', 'wersja oryginalna', 'oryginalna wersja'],            tag: 'Original'    },
        clean_effects:    { streams:['audio'],                    keywords: ['music and effects','music & effects','m&e','m and e'],   tag: 'M&E'         },
        karaoke:          { streams:['audio'],                    keywords: ['karaoke'],                                               tag: 'Karaoke'     },
        default:          { streams:['audio','subtitle','video'], keywords: ['default'],                                               tag: null          },
        attached_pic:     { streams:['video'],                    keywords: [],                                                        tag: null          },
        still_image:      { streams:['video'],                    keywords: [],                                                        tag: null          },
        timed_thumbnails: { streams:['video'],                    keywords: [],                                                        tag: null          },
    };
    // -=-=-= roleFieldsOf / roleFieldsLower [all five] =-=-=-
    // NFC first, so a title stored decomposed (an o followed by a combining diaeresis) matches the precomposed keyword it reads as.
    const roleFieldsOf = (fields) => fields.map((t) => String(t || '').normalize('NFC').toLowerCase().trim()).filter(Boolean);
    // Memoized by stream object (WeakMap, per-run closure): hasDisposition reads a stream's fields repeatedly.
    const roleFieldCache = new WeakMap();
    // Role-signal text from BOTH probes - a title/description/handler can live in ffprobe OR mediaInfo but not both - as FIELDS, each matched on its own
    // (hasDisposition). Joined, a name in two of them read 'name name', whose last and first words spelled a keyword neither copy holds: 'Description of the
    // scenes with the new Audio' read 'audio description' and audio_clean deleted the track (measured on an mkv title, an mp4/mov name a remux moved into the
    // handler beside its title box, and a .mov cut); two different fields did the same ('English Audio' beside an mkv DESCRIPTION 'Description of the mix').
    const roleFieldsLower = (s) => {
        // A stand-in for a track the next pass reads by another name carries that pass's fields (readBackFieldsOf): its index still joins the source's
        // mediaInfo, whose Title holds words the output drops, and a property survives the copies a summary makes where a seeded cache entry does not.
        if (Array.isArray(s.readBackRoleFields)) return s.readBackRoleFields;
        if (roleFieldCache.has(s)) return roleFieldCache.get(s);
        const mi = mediaInfoFor(s);
        // ffprobe's title, a TITLE SimpleTag beside the Name (titleTagText: a 'TITLE-<lang>', which mediaInfo's Title shows only when it was written last),
        // description and handler, then mediaInfo's Title less the handler's echo (mediaInfoOwnTitleParts) and its description. Every tag read
        // goes through getTagCI, as no casing is a safe guess: matroska UPPER-CASES tag keys on write (ffprobe shows HANDLER_NAME, DESCRIPTION), and MediaInfo
        // defines Comment/Description as GENERAL-only, so a per-TRACK value lands in the track's 'extra' bag under whatever spelling the container used. The
        // handler is read as the name it holds (handlerTextOf), so the length bytes a grown .mov name starts with ('HSDH ...') hide no role word. Its echo is
        // left out of the Title because MediaInfoLib can read it distorted: a .mov name as MacRoman, where 'Dubé' is 'Dub√©' and 'dub' a whole word (the next
        // pass read /dub, and clean_and_remux wrote the flag). What the Title holds then is ONE stored value - the title box on mp4 and mov, the title on
        // matroska - so it is one field, read whole: its own ' / ', and a line break MediaInfoLib renders so (mediaInfoFill), are the name's ('Hard
        // of<CR><LF>Hearing' reads /sdh, as the name does). The Title goes through mediaInfoText inside mediaInfoOwnTitleParts, which decodes the object
        // mediainfo.js gives for a value holding a control character: undecoded, a role word in it was missed, and the next pass, once a remux had moved the
        // name into the handler, read a role Expected results had not predicted.
        const fields = roleFieldsOf([getTagCI(s.tags, 'title'), titleTagText(s), getTagCI(s.tags, 'description'),
            handlerTextOf(getTagCI(s.tags, 'handler_name')), mediaInfoOwnTitleParts(s).join(' / '), mediaInfoText(getTagCI(mi?.extra, 'description'))]);
        roleFieldCache.set(s, fields);
        return fields;
    };
    // -=-=-= ROLE_NEGATORS / keywordRegex / matchesKeyword [all five] =-=-=-
    // A keyword naming a role the track lacks does not match: one with a negator word one to three non-alphanumerics before it ('English (Non-SDH)', 'No
    // Commentary', 'ohne Kommentar' - the languages the keywords serve), or '-free'/'-less' after it ('commentary-free'). Read as the role, the Non-SDH
    // subtitle is what remove_sub_sdh deletes and the main 'No Commentary' track what downmix_secondary=delete removes. Accepted false negations, where
    // 'no' or 'sin' means something else: 'Dr. No Commentary', 'Kantoku no Commentary', 'Original Sin Commentary' and a Norwegian 'NO SDH' lose a role only
    // their title gives. Every narrower rule un-negates a real one - negating only at a field's start or after a bracket reads 'English No Commentary' as
    // commentary, and dropping 'no'/'sin' loses 'No Commentary' and 'sin comentarios' - so it can delete a main track, where the false negation costs at
    // most a role read as absent: a commentary read as a main track (measured: removed as a duplicate under audio_clean's method_deduplicate=channel), an
    // SDH or forced subtitle read as plain.
    const ROLE_NEGATORS = ['non', 'no', 'not', 'without', 'ohne', 'sans', 'sin', 'sem', 'senza', 'zonder', 'bez', 'uten', 'utan', 'uden', 'ilman'];
    // The whole-token regex for a keyword list: a keyword matches only when not flanked by a letter/digit - '[sdh]', 'eng-sdh', 'sdh.' match, 'deafening' does
    // not - and an internal space matches any run of non-alphanumerics ('hearing impaired' == 'hearing_impaired'). It is case-sensitive, so the text must
    // already be lowercased. A pure function of the list, so memoized by keyword-array identity rather than recompiled per classifier call; the mov cut
    // (cutName) also reads it, to find where a role phrase lies.
    const keywordRegexCache = new WeakMap();
    const keywordRegex = (keywords) => {
        let re = keywordRegexCache.get(keywords);
        if (!re) {
            const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            // A gap before a token that itself starts with a non-alphanumeric ('music & effects') excludes that character: otherwise the gap and the literal
            // can both take the same '&', and on a title of 'music' plus a long run of '&' the two runs backtrack quadratically (1.7 s at 32k chars, measured)
            // over role text that nothing caps. Every spelling that matched still matches - the gap only stops short of the literal it was about to overlap.
            const gapBefore = (token) => (/^[\p{L}\p{N}]/u.test(token) ? '[^\\p{L}\\p{N}]+' : `[^\\p{L}\\p{N}${token[0].replace(/[\\\]^-]/g, '\\$&')}]+`);
            const pattern = keywords
                .map((k) => k.trim().split(/\s+/).map((token, i) => (i ? gapBefore(token) : '') + esc(token)).join(''))
                .join('|');
            // The negator test (ROLE_NEGATORS) is bounded, so its lookbehind costs the same at every offset of a title nothing caps.
            const negated = `(?<!(?<![\\p{L}\\p{N}])(?:${ROLE_NEGATORS.join('|')})[^\\p{L}\\p{N}]{1,3})`;
            re = new RegExp(`(?<![\\p{L}\\p{N}])${negated}(?:${pattern})(?![\\p{L}\\p{N}])(?!-(?:free|less)(?![\\p{L}\\p{N}]))`, 'u');
            keywordRegexCache.set(keywords, re);
        }
        return re;
    };
    const matchesKeyword = (text, keywords) => keywords.length > 0 && keywordRegex(keywords).test(text);
    // -=-=-= hasDisposition [all five] =-=-=-
    const hasDisposition = (s, key) => {
        const entry = dispositionTypes[key];
        if (!entry) return false;
        if (!entry.streams.includes(codecTypeOf(s))) return false;
        return s.disposition?.[key] === 1 || roleFieldsLower(s).some((t) => matchesKeyword(t, entry.keywords));
    };
    // -=-=-= role classifiers: isCommentary / isDescriptive / isSdh / isLyrics [all five] =-=-=-
    const isCommentary  = (s) => hasDisposition(s, 'comment');
    // A subtitle can carry the raw visual_impaired flag (mkvtoolnix writes it; the sidecar round trip restores it) but the table scopes that key to audio.
    // Read the subtitle case as a RAW flag, deliberately NOT by widening the table entry - that would let its audio-oriented keywords ('audio description')
    // invent the role from a subtitle's title. 'descriptions' remains the keyword-matched subtitle spelling of the same role.
    const isDescriptive = (s) => hasDisposition(s, 'visual_impaired') || hasDisposition(s, 'descriptions')
        || (codecTypeOf(s) === 'subtitle' && s.disposition?.visual_impaired === 1);
    const isSdh         = (s) => hasDisposition(s, 'hearing_impaired') || hasDisposition(s, 'captions');
    const isLyrics      = (s) => hasDisposition(s, 'lyrics');
    // ===== END SHARED: role/disposition classifiers =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: image / cover-art codecs =====
    // -=-=-= IMAGE_CODECS / COVER_FLAGS / isCoverArt [all five] =-=-=-
    // Still-image / cover-art codecs. clean_and_remux drops these video/attachment streams; stream_ordering sorts such video streams last; summariseStream
    // flags them /cover. Two codecs that LOOK like they belong are deliberately ABSENT, for one reason: they are also real moving-picture codecs. mjpeg/mjpegb
    // is camcorder/AVI-era footage, and jpeg2000 is the DCP / IMF / broadcast-mezzanine codec - listing either drops genuine video as cover art, while
    // neither is ever WRITTEN as cover art (mkv attaches image/jpeg or image/png; the mp4 covr atom encodes only JPEG or PNG). Real cover art in those
    // codecs still matches via the disposition clause below - mp4 marks it attached_pic, and ffprobe reports an mkv image attachment as an attached_pic
    // video stream - so a dispositionless mjpeg/jpeg2000 video stream reads as real video, the fail-safe direction. nb_frames cannot substitute for the
    // disposition test: in mkv it is N/A for real MJPEG video AND for cover art. A Matroska image attachment that a plain -map 0 -c copy has written out as a
    // one-frame video track carries no flag, and in mjpeg no image codec either, but it keeps the attachment's filename and mimetype tags (image/jpeg,
    // image/png; measured 2026-12-02 on jellyfin 8.1.2). No real video track carries an image mimetype, so the mimetype clause names it cover art.
    const IMAGE_CODECS = ['png', 'apng', 'gif', 'bmp', 'webp', 'tiff', 'qoi'];
    const COVER_FLAGS = ['attached_pic', 'still_image', 'timed_thumbnails'];
    // Reads ffprobe fields only - the raw flags, on a video stream as dispositionTypes scopes them, never hasDisposition, whose
    // keyword half reaches mediaInfoFor - so it is safe on another file's streams (the library original's, in primaryVideo and
    // stream_ordering's truncation check). A keyword added to those three dispositionTypes rows is not read here.
    const isCoverArt = (s) => IMAGE_CODECS.includes(codecNameOf(s))
        || (codecTypeOf(s) === 'video' && (COVER_FLAGS.some((k) => s.disposition?.[k] === 1) || /^image\//i.test(getTagCI(s.tags, 'mimetype'))));
    // ===== END SHARED: image / cover-art codecs =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: codec name resolution =====
    // -=-=-= codecAliases [all five] =-=-=-
    // Prefix → canonical codec key (e.g. wmav1 → wma).
    const codecAliases = [
        ['pcm_alaw',  'g711'],   // G.711 A-law: LOSSY 8-bit companded telephony (64 kbps/ch), NOT lossless - carve out before the generic pcm_ fold
        ['pcm_mulaw', 'g711'],   // G.711 mu-law: same
        ['pcm_',   'pcm'],
        ['dsd',    'dsd'],       // DSD / SACD (1-bit): fold dsd_lsbf/dsd_msbf(_planar) to one lossless key
        ['mp4als', 'als'],       // MPEG-4 ALS: fold the mp4-wrapped spelling to the 'als' codecInfo key (a bare 'als' resolves directly)
        ['adpcm',  'adpcm'],
        ['gsm',    'gsm'],      // GSM 06.10 full-rate and the Microsoft variant (gsm_ms) are one speech family - fold to one key
        ['qdm',    'qdm'],      // QDesign Music 1 and 2 (qdmc/qdm2), old QuickTime - fold to one key
        ['musepack', 'mpc'],   // ffprobe reports musepack7/musepack8 (mpc7/mpc8 are only the DECODER names); fold both to the mpc key
        ['wmavoice', 'wmavoice'],   // WMA Voice: low-bitrate SPEECH codec, not music-grade WMA - keep distinct so the wmav prefix below doesn't score it as full WMA
        ['wmav',   'wma'],
        ['atrac',  'atrac'],
        ['mpegh',  'mpegh3d'],   // ffmpeg reports MPEG-H 3D Audio as mpegh_3d_audio; map it to the codecInfo key so it scores + gets object-audio protection
        ['aac_latm', 'aac'],     // AAC in MPEG-TS/LATM (broadcast/DVR .ts captures) reports codec_name aac_latm; fold to aac so it scores + displays as AAC, not an unknown codec
    ];
    // -=-=-= foldCodecAlias [all five] =-=-=-
    // A normalised codec name with its alias prefix folded to the canonical key (first matching row wins) and nothing more: resolveCodecName's first
    // step, and on its own the fold an identity check wants.
    const foldCodecAlias = (codec) => {
        for (const [prefix, replacement] of codecAliases) if (codec.startsWith(prefix)) return replacement;
        return codec;
    };
    // -=-=-= resolveCodecName [all five] =-=-=-
    // Folds aliases (foldCodecAlias), maps dca->dts, then refines DTS into its HD MA / HR / Express subtype (further into the _x variant when DTS:X is
    // detected) and eac3/truehd into eac3atmos/truehdatmos - scoring for the carriers that score, accurate display labels for the rest. Each refinement
    // checks longName, the ffprobe profile AND mediaInfo's Format_Commercial_IfAny, because no single source is complete: DTS longName in MP4/M4V is
    // "DCA (DTS Coherent Acoustics)" with no subtype keyword, and an E-AC-3 longName carries no Atmos marker (an editable title tag never counts - it
    // does not imply a real Atmos substream). DTS:X detection is best-effort: MediaInfo's own maintainers note the "XLL X" signal is incomplete for an
    // undocumented format, so a real DTS:X track may still classify as the plain subtype - never the reverse, since detection only fires on an actual
    // reported value, never on the absence of one.
    const resolveCodecName = (stream) => {
        let codec = foldCodecAlias(codecNameOf(stream));
        const longName = (stream.codec_long_name || '').toLowerCase().trim();

        // Fold dca -> dts before the DTS subtype refinements below, which are gated on the 'dts' name
        if (codec === 'dca')
            codec = 'dts';

        const profile    = (stream.profile || '').toLowerCase().trim();
        const mi         = mediaInfoFor(stream);
        const commercial = (mi?.Format_Commercial_IfAny || '').toLowerCase();
        if (codec === 'dts') {
            if      (longName.includes('master')          || profile.includes('hd ma')  || commercial.includes('master'))
                codec = 'dtsma';
            else if (longName.includes('high resolution') || profile.includes('hra')    || commercial.includes('high resolution'))
                codec = 'dtshr';
            else if (longName.includes('express')         || profile.includes('express')|| commercial.includes('express'))
                codec = 'dtsexpress';

            const DTS_X_VARIANT = { dtsma: 'dtsmax', dtshr: 'dtshrx', dts: 'dtsx', dtsexpress: 'dtsexpressx' };
            if (DTS_X_VARIANT[codec]) {
                // MediaInfo marks DTS:X as the token "XLL X" in Format_AdditionalFeatures (plain DTS-HD is "XLL"). Matched as a whole token, NOT a raw
                // substring, so a hypothetical "XLL X96"/"XLL XBR" can't false-positive.
                const additionalFeatures = (mi?.Format_AdditionalFeatures || '').toLowerCase();
                // ffprobe fallback: jellyfin reports DTS:X in `profile` ("DTS-HD MA + DTS:X") - the only object-audio signal when mediaInfo is absent.
                if (/\bxll x\b/.test(additionalFeatures) || /dts:?x/.test(profile))
                    codec = DTS_X_VARIANT[codec];
            }
        } else if ((codec === 'eac3' || codec === 'truehd') && (longName.includes('atmos') || commercial.includes('atmos') || profile.includes('atmos')))
            codec = codec === 'eac3' ? 'eac3atmos' : 'truehdatmos';

        return codec;
    };
    // -=-=-= codecDisplayName [all five] =-=-=-
    // Friendly display token for the codecs resolveCodecName REFINES beyond the bare codec_name; anything else falls back to its own raw codec_name
    // (pcm_s16le keeps its bit depth) - this only ever ADDS subtype detail, never collapses an already-informative name. Null-prototype, so a codec_name
    // spelling an Object.prototype member ('constructor') misses the table instead of displaying an inherited function.
    const CODEC_DISPLAY = Object.assign(Object.create(null), {
        dtsma:   'dts-hd-ma',   dtsmax:      'dts-hd-ma-x',
        dtshr:   'dts-hd-hr',   dtshrx:      'dts-hd-hr-x',
        dtsx:    'dts-x',       dtsexpress:  'dts-express',   dtsexpressx: 'dts-express-x',
        eac3atmos: 'eac3-atmos', truehdatmos: 'truehd-atmos', mpegh3d: 'mpeg-h',
    });
    const codecDisplayName = (stream) => CODEC_DISPLAY[resolveCodecName(stream)] || codecNameOf(stream) || 'unknown';
    // ===== END SHARED: codec name resolution =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: mp4-family container =====
    // -=-=-= isMp4Family [all five] =-=-=-
    // The mp4/mov container family: the containers whose -c copy keeps a custom GLOBAL tag (a sibling plugin's awk_* marker) only under `-movflags
    // use_metadata_tags` (see mp4TagPlan), and the container test behind the mp4 `-strict` gates. .m4b, .f4v and .ismv are written through -f mp4
    // (OUTPUT_MUXER_BY_EXT), and every behaviour this family gates reads back from each as from an .mp4: the hvc1 and Dolby Vision fourccs, default and
    // role flags, faststart, the marker under use_metadata_tags, mov_text, chapters, covr, tmcd and the -strict unofficial boxes (jellyfin-ffmpeg 8.1.2
    // and mediainfo.js 0.2.0, 2026-12-10). One source so no consumer drifts on the set (isQtVideoContainer, the video-only hvc1 gate, leaves out m4a).
    const isMp4Family = (container) => ['mp4', 'm4v', 'mov', 'm4a', 'm4b', 'f4v', 'ismv'].includes(String(container || '').toLowerCase());
    // -=-=-= MP4_NATIVE_TAGS (+ MP4_REGENERATED_TAGS) [all five] =-=-=-
    // The global tags the mov muxer stores WITHOUT use_metadata_tags - as iTunes atoms in mp4/m4v/m4a, as QuickTime udta strings in mov - measured on jellyfin
    // 8.1.2 by writing each and reading it back (awk-ffmpeg-test's fmtprobe tag:native re-measures it per node). A flagless mux drops every other key.
    const MP4_NATIVE_TAGS = {
        mp4: ['title', 'artist', 'album_artist', 'composer', 'album', 'date', 'comment', 'genre', 'copyright', 'grouping', 'lyrics', 'description', 'synopsis',
            'show', 'episode_id', 'network', 'keywords', 'track', 'disc', 'compilation', 'gapless_playback', 'hd_video', 'media_type', 'episode_sort',
            'season_number'],
        mov: ['title', 'artist', 'album', 'date', 'comment', 'genre', 'copyright', 'location', 'make', 'model'],
    };
    // Tags the muxer rebuilds itself (ftyp, mvhd, the video track's own timecode, its own encoder string) or every write restates (creation_time,
    // creationTimeArg), so a flagless mux loses none of them.
    const MP4_REGENERATED_TAGS = ['major_brand', 'minor_version', 'compatible_brands', 'creation_time', 'encoder', 'timecode'];
    // -=-=-= mp4TagPlan [all five] =-=-=-
    // Whether an mp4-family output needs `-movflags use_metadata_tags`, and what a mux without it leaves behind. The flag is the ONLY way such a file keeps a
    // custom global key, but it is not free: the muxer then writes EVERY global tag as a QuickTime mdta key instead of its native form, which iTunes-style
    // readers (mutagen, so Picard and beets) and Apple's own players cannot read while ffprobe still shows every tag, and mp4/m4v/m4a lose their covr cover
    // art - ffmpeg cannot write covr beside mdta keys (measured 2026-12-02, jellyfin 8.1.2). So it is set only when the output will carry an awk_* marker, the
    // one tag whose loss makes a sibling redo its work; otherwise the native tags keep their readable form and any other custom key is dropped (`dropped`).
    // A `normalize-` awk_video fence is no such marker: normalize fires only on a mismatch its own encode removes, so video_clean writes none into the mp4
    // family, and one an earlier version wrote lapses on the next flagless mux. `writes` holds the global keys this run sets (an empty value clears one);
    // keys match case-insensitively, as ffmpeg's -metadata does.
    const mp4TagPlan = (container, formatTags, writes = {}) => {
        const c = String(container || '').toLowerCase();
        if (!isMp4Family(c)) return { flag: false, markers: [], dropped: [] };
        const out = new Map();
        for (const [k, v] of [...Object.entries(formatTags || {}), ...Object.entries(writes)]) out.set(k.toLowerCase(), [k, String(v ?? '').trim()]);
        const kept = [...out.values()].filter(([, v]) => v !== '');
        const markers = kept.filter(([k, v]) => /^awk_/i.test(k) && !(k.toLowerCase() === 'awk_video' && /^normalize-/i.test(v))).map(([k]) => k);
        const native = MP4_NATIVE_TAGS[c === 'mov' ? 'mov' : 'mp4'];
        const dropped = markers.length ? [] : kept.map(([k]) => k)
            .filter((k) => !/^awk_/i.test(k) && !native.includes(k.toLowerCase()) && !MP4_REGENERATED_TAGS.includes(k.toLowerCase()));
        return { flag: markers.length > 0, markers, dropped };
    };
    // -=-=-= mp4MovflagsArg [all five] =-=-=-
    // The one -movflags an mp4-family output carries, built in one place because a later -movflags without a leading + replaces the earlier value:
    // use_metadata_tags where mp4TagPlan asks for it, and +faststart, which writes the moov - the file's index - ahead of the media, so a player starts and
    // seeks on progressive download or remote direct play without fetching the tail first. Every mp4-family write the other four plugins make front-loads,
    // so a file one of them remuxed reaches stream_ordering fronted and its method_mp4_faststart has no remux of its own to force; stream_ordering passes
    // `faststart` false for that input's strip, and only it ever remuxes for the flag alone. It moves the moov and nothing else (packets, tags, chapters, tmcd
    // tracks, covers and Dolby Vision boxes read back identical; mediaInfo's IsStreamable turns Yes) by writing the whole file once more at the end of the
    // mux: 0.2-1.2x a plain -c copy remux's wall time (CPU-saturated to idle M1, 291 MB to 2.5 GB, jellyfin 7.1.4, 2026-11-09).
    const mp4MovflagsArg = (container, plan, faststart = true) => {
        const flags = `${plan.flag ? 'use_metadata_tags' : ''}${faststart && isMp4Family(container) ? '+faststart' : ''}`;
        return flags ? ` -movflags ${flags}` : '';
    };
    // -=-=-= isMp4Cover (+ mp4CoversLost) [all five] =-=-=-
    // A cover the mp4/mov muxer stores as an iTunes covr atom rather than as a track: a video stream whose ONLY disposition is attached_pic, the muxer's own
    // test - one with another flag beside it (attached_pic+default) is written as a one-frame video track instead, in mov too, and read back as plain video.
    // The mov demuxer reports a covr cover after every track, the chapter and tmcd tracks the muxer writes included, wherever it was mapped; ffmpeg writes the
    // atom after every track, and only a file whose udta precedes its tracks (another tool's layout) reports its cover first. Measured 2026-12-02 on jellyfin
    // 8.1.2 in mp4, m4v (the ipod muxer and -f mp4) and mov, with one cover and two.
    const isMp4Cover = (s) => codecTypeOf(s) === 'video' && s.disposition?.attached_pic === 1
        && Object.entries(s.disposition).every(([k, v]) => k === 'attached_pic' || v !== 1);
    // The covers among `kept` (the streams a plugin maps into the output) the container will not store: every one in mov (the QuickTime flavour writes no covr
    // at all, flag or not), and in mp4/m4v/m4a the ones use_metadata_tags costs. The plugins that drop cover art themselves pass none; the others leave these
    // out of their Expected results line too, so the summary and the warning agree.
    const mp4CoversLost = (plan, container, kept = []) => {
        const c = String(container || '').toLowerCase();
        return isMp4Family(c) && (c === 'mov' || plan.flag) ? kept.filter(isMp4Cover) : [];
    };
    // -=-=-= mp4TagPlanLog (+ TAG_KEY_LOG_MAX) [all five] =-=-=-
    const TAG_KEY_LOG_MAX = 40;   // several keys share one line, and a key is a name rather than free text, so each echo is kept short
    // What the plan costs, as log lines: the native tags the flag rewrites, the custom keys a flagless mux leaves behind, and each cover mp4CoversLost
    // names (same `kept` argument). The rewrite is said on every mux that keeps a marker: nothing else names it, so a library recovered into mp4 lost
    // its readable tags in silence, and the marker is permanent.
    const mp4TagPlanLog = (plan, container, kept = []) => {
        const c = String(container || '').toLowerCase();
        const names = (keys) => keys.map((k) => logSafe(k, TAG_KEY_LOG_MAX)).join(', ');
        let log = '';
        if (plan.flag) {
            log += `☒Keeping the ${names(plan.markers)} marker in .${c} writes every tag as a QuickTime metadata key, which taggers and Apple players`
                + ' cannot read (Matroska keeps both)\n';
        }
        if (plan.dropped.length) {
            log += `☒Not carrying ${names(plan.dropped)} - .${c} has no standard tag for ${plan.dropped.length === 1 ? 'it' : 'them'}`
                + `, and keeping one would rewrite every other tag in a form taggers cannot read${c === 'mov' ? '' : ' and drop any cover art'}\n`;
        }
        for (const s of mp4CoversLost(plan, c, kept)) {
            log += c === 'mov' ? `☒${streamTag(s.index)} Cover art dropped - .mov cannot store it\n`
                : `☒${streamTag(s.index)} Cover art dropped - keeping the ${names(plan.markers)} marker in .${c} takes QuickTime metadata keys, and ffmpeg `
                + 'cannot write cover art beside them\n';
        }
        return log;
    };
    // -=-=-= isMp4ChapterTrack [all five] =-=-=-
    // An mp4-family file's chapter track. ffmpeg's mov demuxer reads the chapters out of the text track a 'chap' reference names and reports it as a DATA
    // stream (bin_data, one sample per chapter) under its fourcc - 'text' where ffmpeg wrote it, 'tx3g' where GPAC/MP4Box did - and the mp4/mov muxer writes
    // the chapters back as a fresh 'text' track of that shape on every -c copy. So no remux into the mp4 family removes it, and mapping it is worse:
    // mp4/m4v/m4a write the copy as a second, junk 'gpmd' data track (one more each pass), and mov refuses it ("Tag text incompatible with output codec id",
    // exit 183) - measured for both fourccs on jellyfin 8.1.2, 2026-12-02. Every plugin writing an mp4-family output leaves it unmapped, and clean_and_remux
    // never counts that as work (a removal the muxer undoes emits the same preset every pass, which Tdarr errors); its remux into Matroska removes it like any
    // data stream, Matroska carrying the chapters natively. The fourcc list stays closed: every other data track is left to the plugin's data rule (the other
    // four copy it; clean_and_remux removes it), and a 'tx3g' track no chapter reference names is demuxed as a mov_text subtitle, not as data. The demuxer is
    // read from format_name, never the extension. Tdarr probes without -show_chapters, so chapters are known from mediaInfo's Menu tracks or from the track's
    // own nb_frames, the chapter count ffmpeg reads (equal at 1, 3, 4, 7 and 20 chapters), which still answers when mediaInfo did not scan the file; a
    // chapter-fourcc track with neither holds no chapter to rebuild and is removed like any other. awk-ffmpeg-test's fmtprobe rebuild:* rows re-measure it.
    const isMp4ChapterTrack = (s) => String(file?.ffProbeData?.format?.format_name || '').split(',').some(isMp4Family)
        && codecTypeOf(s) === 'data' && ['text', 'tx3g'].includes(String(s.codec_tag_string || '').toLowerCase())
        && ((file?.mediaInfo?.track || []).some((t) => t?.['@type'] === 'Menu') || Number(s.nb_frames) > 0);
    // -=-=-= mp4TimecodeFps (+ MP4_TMCD_MAX_FPS) [all five] =-=-=-
    // Above this the muxer refuses at the trailer a tmcd it has already created (mp4TimecodeArgs).
    const MP4_TMCD_MAX_FPS = 255;
    // The whole fps the mp4/mov muxer times a tmcd by: the rate rounded to nearest as its ROUNDED_DIV does (255.4 is 255, 255.5 is 256), or 0 for a rate
    // without a positive numerator and denominator.
    const mp4TimecodeFps = (rate) => {
        const [num, den] = String(rate || '').split('/').map(Number);
        return num > 0 && den > 0 ? Math.floor((num + Math.floor(den / 2)) / den) : 0;
    };
    // -=-=-= isTmcdTrack (+ mp4GlobalTimecodeKey, MP4_TIMECODE, mp4TimecodeAccepted, mp4VideoTimecode, mp4TimedVideo) [all five] =-=-=-
    // A tmcd timecode track. Every rule below measured 2026-12-02 on jellyfin 8.1.2; awk-ffmpeg-test's fmtprobe create:tmcd* rows re-measure them.
    const isTmcdTrack = (s) => codecTypeOf(s) === 'data' && String(s.codec_tag_string || '').toLowerCase() === 'tmcd';
    const mp4GlobalTimecodeKey = () => Object.keys(file?.ffProbeData?.format?.tags || {}).find((k) => k.toLowerCase() === 'timecode');
    // A timecode as libavutil's av_timecode_init_from_string parses it, sscanf "%d:%d:%d%c%d": blanks may lead each number and a sign may lead it, no field is
    // range-checked (99 frames, -01 or 25 hours all write a track), trailing text is ignored, and any separator before the frames but ':' means drop-frame.
    const MP4_TIMECODE = /^[ \t\n\v\f\r]*[+-]?\d+:[ \t\n\v\f\r]*[+-]?\d+:[ \t\n\v\f\r]*[+-]?\d+(\D)[ \t\n\v\f\r]*[+-]?\d+/;
    // Whether the muxer writes a tmcd for `timecode` at `rate`: it times the track by that frame rate in whole fps (mp4TimecodeFps), and below 1 fps writes
    // none (a cover's 0/0, a 1/3 fps stream - but a PNG-codec video or an attached picture at 25/1 gets one), nor for drop-frame at a rate that does not round
    // to a multiple of 30 (29.97, 30, 59.94 and 60 take it; 23.976, 24, 25 and 50 do not), and above 255 none is written either: mp4TimecodeArgs stops the one
    // that would fail the mux (`cap`, which mp4OverfastVideo lifts).
    const mp4TimecodeAccepted = (timecode, rate, cap = MP4_TMCD_MAX_FPS) => {
        const sep = (MP4_TIMECODE.exec(String(timecode ?? '')) || [])[1];
        const fps = mp4TimecodeFps(rate);
        return sep !== undefined && fps >= 1 && fps <= cap && (sep === ':' || fps % 30 === 0);
    };
    // The string a video's tmcd is written from: the muxer reads the file's global timecode whenever the file has that tag, even an empty one, and the stream's
    // own only otherwise (a global 02:00:00:00 beside a video 01:00:00:00 writes 02:00:00:00; a global 'garbage' beside a valid video tag writes none).
    const mp4VideoTimecode = (v) => {
        const key = mp4GlobalTimecodeKey();
        return key === undefined ? getTagCI(v.tags, 'timecode') : String(file.ffProbeData.format.tags[key] ?? '');
    };
    // A video stream the mp4/mov muxer writes a tmcd for: each one it accepts gets a tmcd of its own (two videos under a global timecode, two).
    const mp4TimedVideo = (v) => codecTypeOf(v) === 'video' && mp4TimecodeAccepted(mp4VideoTimecode(v), v.avg_frame_rate);
    // -=-=-= mp4TimecodeArgs (+ mp4OverfastVideo, mp4OverfastFor, mp4TimecodeLog) [all five] =-=-=-
    // A video the muxer cannot time a tmcd for: above 255 fps it still creates the track, then refuses it at the trailer ("fps 300 is too large", exit 234), so
    // the file errors on every requeue. Judged on a stream as the output writes it (a copy at its avg_frame_rate, an encode at the rate it writes or, marked
    // rateUpTo, the most it can); a rateUpTo encode may run slower than that bound (video_clean's encodeRateUpTo says why), and the remedy applies all the
    // same, because a missing one fails the mux where a needless one only loses a timecode. Measured 2026-12-02 on jellyfin 8.1.2 in mp4, mov and -f mp4: 255/1
    // and 1277/5 write a tmcd, 511/2, 256/1 and 300/1 fail (fmtprobe create:tmcd-fps re-measures it).
    const mp4OverfastVideo = (v) => codecTypeOf(v) === 'video' && mp4TimecodeAccepted(mp4VideoTimecode(v), v.avg_frame_rate, Infinity)
        && mp4TimecodeFps(v.avg_frame_rate) > MP4_TMCD_MAX_FPS;
    // The fast video whose timecode a source tmcd carries.
    const mp4OverfastFor = (s, kept) => kept.find((v) => mp4OverfastVideo(v) && mp4VideoTimecode(v) === getTagCI(s.tags, 'timecode'));
    // The output-side args that keep a fast video from failing the whole mp4-family mux, over `kept`, the streams as the output writes them in output order.
    // A copied tmcd (mov) stops the muxer creating any and is timed by its own sample description, so it needs nothing. Where no other kept video gets a tmcd,
    // -write_tmcd 0 turns the muxer's tmcd creation off: it loses nothing more and keeps a global timecode that use_metadata_tags stores. Where one does, that
    // switch would take its tmcd too, so only the fast video's timecode is cleared, by its place among the output's video streams; a global timecode beats
    // every video's own, so it is cleared as well and restated on each other video, which then writes exactly the tmcd it would have. Each remedy exits 0
    // (measured with mp4OverfastVideo's rates).
    const mp4TimecodeArgs = (container, kept) => {
        if (!isMp4Family(container) || kept.some(isTmcdTrack)) return '';
        const videos = kept.filter((s) => codecTypeOf(s) === 'video');
        const fast = videos.filter(mp4OverfastVideo);
        if (!fast.length) return '';
        if (!videos.some(mp4TimedVideo)) return ' -write_tmcd 0';
        const key = mp4GlobalTimecodeKey();
        const global = key === undefined ? null : escMeta(file.ffProbeData.format.tags[key]);
        return (global === null ? '' : ' -metadata timecode=') + videos.map((v, n) => (fast.includes(v) ? ` -metadata:s:v:${n} timecode=`
            : global === null ? '' : ` -metadata:s:v:${n} "timecode=${global}"`)).join('');
    };
    // A line for each fast video, whose timecode is lost; a rateUpTo one's names the rate as an upper bound.
    const mp4TimecodeLog = (container, kept) => (mp4TimecodeArgs(container, kept) ? kept.filter(mp4OverfastVideo) : []).map((v) => {
        const [c, fps] = [String(container).toLowerCase(), mp4TimecodeFps(v.avg_frame_rate)];
        const why = v.rateUpTo ? `it can run at up to ${fps} fps, and the .${c} muxer cannot time one above ${MP4_TMCD_MAX_FPS}`
            : `the .${c} muxer cannot time one at ${fps} fps (${MP4_TMCD_MAX_FPS} at most)`;
        return `☐${streamTag(v.index)} Writing no tmcd timecode track for this video - ${why}, so its timecode is lost\n`;
    }).join('');
    // -=-=-= isMp4RebuiltTimecode (+ mp4TimecodeCount, mp4RebuiltTimecodes) [all five] =-=-=-
    // How many tmcds the muxer writes for `kept`, the streams as the output writes them: one per mp4TimedVideo stream the output maps, none beside a copied
    // tmcd (mov) - each written from its video's mp4VideoTimecode, never from a source track. A copied tmcd (mov) is kept, and listed so, whatever its timecode
    // or reference (fmtprobe create:tmcd-copied) - bar a zero-duration one whose sample sits first in the file, which the mov demuxer drops on the next read
    // and no probe tells from one that survives.
    const mp4TimecodeCount = (kept) => (kept.some(isTmcdTrack) ? 0 : kept.filter(mp4TimedVideo).length);
    // The source tmcds left out of the map that come back: one per kept timed video, a tmcd whose own timecode tag is the one that video is written with, then
    // the first left in file order for each video none matches; the rest are lost. A PNG-codec video stored first at 05:00:00:00 beside an h264 at 01:00:00:00,
    // each with its own tmcd, keeps the h264's when the PNG is dropped, and so does a ProRes proxy in a .mov (measured 2026-10-23; fmtprobe create:tmcd-cap and
    // create:tmcd-pair). Under a global timecode every video asks for that one, so a tmcd it does not match comes back carrying the file's timecode, as its
    // line says.
    const mp4RebuiltTimecodes = (kept) => {
        const left = (file?.ffProbeData?.streams || []).filter((x) => isTmcdTrack(x) && !kept.some((k) => k.index === x.index));
        const paired = [];
        let unpaired = 0;
        for (const v of mp4TimecodeCount(kept) ? kept.filter(mp4TimedVideo) : []) {
            const at = left.findIndex((x) => getTagCI(x.tags, 'timecode') === mp4VideoTimecode(v));
            if (at < 0) unpaired += 1;
            else paired.push(...left.splice(at, 1));
        }
        return [...paired, ...left.slice(0, unpaired)];
    };
    // A tmcd timecode track the mp4/mov muxer puts back when a remux leaves it out, so the output reads exactly as the copy would have (measured 2026-10-01
    // and 2026-10-22: 01:00:00:00 in and out). That holds for a tmcd the video track does not reference (no 'tref') too: the video then shows no timecode
    // tag, but the mov demuxer puts the track's timecode in the global tags, and the muxer writes the track back from those (measured 2026-10-23 on an mp4
    // and a mov with the reference removed).
    const isMp4RebuiltTimecode = (s, kept) => isTmcdTrack(s) && mp4RebuiltTimecodes(kept).some((x) => x.index === s.index);
    // -=-=-= mp4CreatedTracks (+ MP4_CHAPTER_KEY) [all five] =-=-=-
    // mediaInfo's Menu keys each chapter by its start time (_00_01_23_456).
    const MP4_CHAPTER_KEY = /^_(\d{2})_(\d{2})_(\d{2})_(\d{3})$/;
    // The tracks an mp4-family mux writes that no source stream stands behind, as the next pass's ffprobe reports them, so an Expected results line matches the
    // next Input streams line: a chapter track (data, bin_data, 'text') when the file has chapters but no source chapter track (isMp4ChapterTrack), and a tmcd
    // (data, no codec name, 'tmcd') for each one mp4TimecodeCount counts in `kept` beyond the source tmcds it rebuilds. Index -1, so no mediaInfo track joins
    // either. mp4 and mov write both, as do .m4v and .m4a under the -f mp4 outputMuxerArg forces (the ipod muxer an .m4v selects by extension writes no tmcd),
    // and a copied tmcd (mov) stops the muxer writing any. Measured 2026-12-02 on jellyfin 8.1.2 and mediainfo.js 0.2.0; awk-ffmpeg-test's fmtprobe create:*
    // and miprobe mi:menu* rows re-measure it. Summary only: nothing is mapped or counted as work.
    const mp4CreatedTracks = (container, kept) => {
        if (!isMp4Family(container)) return [];
        const streams = file?.ffProbeData?.streams || [];
        // The muxer writes the chapter track from chapter TITLES, empty ones included: a list with none writes a Nero list alone. Tdarr probes without
        // -show_chapters, so they are read off mediaInfo's Menu, which lists an empty title not at all, while the mov demuxer gives every Nero entry a title.
        // So a track is promised for any chapter key, and for a Menu naming no field (every title empty, Nero or Matroska). mediainfo.js spells a
        // Matroska chapter with no title at all as its own start time, exactly as it spells one titled with that time (once ffmpeg has written the file,
        // which stores no chapter language - one tagged with a language reads 'en:...'), and the two cannot be told apart without -show_chapters; the
        // titled shape is the one promised, measured 2026-11-14 on the sample corpus's Matroska files: one chapter titled its own start time (Anime
        // Sample1, read back bare after any ffmpeg remux, whose mp4 copy gains the chapter track) and no untitled one, so a file whose chapters carry
        // no title at all - whose mp4 copy writes only a Nero list - is the residual that promises a track the next pass does not read. A zero-entry Nero
        // list reads as an empty one, though ffmpeg writes a list only for a file with chapters. An MPEG-TS program Menu and a QuickTime chapter track's
        // own Menu name fields and key no chapter, so neither counts.
        const titled = (t) => Object.keys(t).every((k) => ['@type', '@typeorder', ''].includes(k))
            || Object.keys(t.extra || {}).some((k) => MP4_CHAPTER_KEY.test(k));
        const chapters = !streams.some(isMp4ChapterTrack) && (file?.mediaInfo?.track || []).some((t) => t?.['@type'] === 'Menu' && titled(t));
        const rebuilt = mp4RebuiltTimecodes(kept).length;
        return [...(chapters ? [{ index: -1, codec_type: 'data', codec_name: 'bin_data', codec_tag_string: 'text' }] : []),
            ...Array.from({ length: mp4TimecodeCount(kept) - rebuilt }, () => ({ index: -1, codec_type: 'data', codec_tag_string: 'tmcd' }))];
    };
    // -=-=-= mp4RebuiltLine (+ mp4RebuiltLast) [all five] =-=-=-
    // A track left out of the map that the muxer rebuilds (isMp4ChapterTrack, isMp4RebuiltTimecode) is still in the output, so its line is a ☑.
    const mp4RebuiltLine = (s, container) => {
        const timecode = mp4GlobalTimecodeKey() !== undefined ? "the file's timecode" : "the video track's timecode";
        const [what, from] = isMp4ChapterTrack(s) ? ['chapter', 'the chapters'] : ['tmcd timecode', timecode];
        return `☑${streamTag(s.index)} Keeping the ${what} track - the .${String(container).toLowerCase()} muxer rebuilds it from ${from}\n`;
    };
    // The muxer writes the tracks it rebuilds after every mapped stream, the chapter track first and then each tmcd (measured 2026-10-22), so an Expected
    // results line lists them last in that order: this moves the items of `list` (anything carrying a source index) that are among `rebuilt` to the end, and
    // slots the `created` tracks (mp4CreatedTracks) in by the same rule - a chapter track ahead of every tmcd, each tmcd last - each made a list item by
    // `wrap`. Into an mp4-family `container` a kept cover (isMp4Cover, judged on the source stream at the item's index) goes after all of them, where the next
    // pass reads it.
    const mp4RebuiltLast = (container, list, rebuilt, created = [], wrap = (s) => s) => {
        const cover = (x) => isMp4Family(container) && isMp4Cover((file?.ffProbeData?.streams || []).find((s) => s.index === x.index));
        const rank = (x) => { const s = rebuilt.find((r) => r.index === x.index); return !s ? 0 : isMp4ChapterTrack(s) ? 1 : 2; };
        const out = list.filter((x) => !cover(x)).sort((a, b) => rank(a) - rank(b));
        const firstTmcd = out.findIndex((x) => rank(x) === 2);
        out.splice(firstTmcd < 0 ? out.length : firstTmcd, 0, ...created.filter((s) => !isTmcdTrack(s)).map(wrap));
        return [...out, ...created.filter(isTmcdTrack).map(wrap), ...list.filter(cover)];
    };
    // ===== END SHARED: mp4-family container =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: matroska-family container =====
    // -=-=-= isMatroskaFamily [all five] =-=-=-
    // The Matroska family: mkv, its audio (mka), subtitle (mks) and stereoscopic 3D (mk3d) spellings, and WebM, the Matroska subset. All of them store
    // arbitrary tags and flags natively, so each "does this survive a remux" test starts here - and each consumer keeps its own measurement of the property it
    // relies on. A .mk3d reads exactly as the same bytes named .mkv (every ffprobe and mediaInfo field, measured on jellyfin 8.1.2 and mediainfo.js 0.2.0), and
    // a plugin writing a file back into its own container writes a .mk3d through -f matroska (outputMuxerArg).
    const isMatroskaFamily = (container) => ['mkv', 'mka', 'mks', 'mk3d', 'webm'].includes(String(container || '').toLowerCase());
    // ===== END SHARED: matroska-family container =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: read-back dispositions =====
    // -=-=-= carriesDisposition / MOV_UNSTORED_ROLES (+ readBackDispositions) [all five] =-=-=-
    // Whether an output's command writes any -disposition at all (readBackDispositions' `manual`). Quoted values are blanked first, so a title holding
    // ' -disposition:' is no write - escMeta leaves no double quote inside a value.
    const carriesDisposition = (args) => /(^|\s)-disposition[:\s]/.test(String(args || '').replace(/"[^"]*"/g, '""'));
    // The role flags a .mov stores none of (measured at readBackDispositions' last rule).
    const MOV_UNSTORED_ROLES = ['forced', 'comment', 'hearing_impaired', 'captions', 'visual_impaired', 'descriptions', 'dub', 'original'];
    // The dispositions an output is read back with, as its Expected results line shows them: `list` is the line's items in output order, `streamOf` reads an
    // item's stream, `withStream` makes an item of a changed copy, and `manual` is carriesDisposition's answer. Summary only - no plugin overrides these flags,
    // and only an audio or subtitle token prints a default one. ffmpeg and the mov muxer change flags no plugin asks for, each rule beside the code that
    // applies it (measured 2026-12-02 on jellyfin 8.1.2; the FFmpeg 8.1 source agrees - fftools set_dispositions, movenc enable_tracks).
    const readBackDispositions = (container, list, manual, streamOf = (x) => x, withStream = (x, s) => s, restated = new Set()) => {
        const mp4 = isMp4Family(container);
        if (!mp4 && !isMatroskaFamily(container)) return list;
        const flagged = (x, flags) => withStream(x, { ...streamOf(x), disposition: { ...(streamOf(x).disposition || {}), ...flags } });
        const out = [...list];
        // A type none of whose streams is default gets one from two writers. ffmpeg itself, on an output whose command carries no -disposition, makes the first
        // stream of each type that has two or more default - an attached_pic stream counted but never chosen - and one -disposition anywhere switches that off
        // for the whole output; Matroska (mkv and webm measured) and the mp4 family store the flag, while MPEG-TS and AVI read every stream back undefaulted,
        // so nothing is shown there. The mov muxer, into the mp4 family, enables the first video, audio and subtitle track - a lone track too, whatever
        // -disposition says - and the mov demuxer reads an enabled track as default; a cover (isMp4Cover) is no track, and a chapter or tmcd track the muxer
        // writes is never enabled. Measured on an mkv's undefaulted subtitles, a lone audio written with -disposition 0, and an mp4 whose default subtitle is
        // dropped, whose next subtitle then reads default.
        for (const type of ['video', 'audio', 'subtitle']) {
            const ofType = out.filter((x) => codecTypeOf(streamOf(x)) === type);
            if (ofType.some((x) => streamOf(x).disposition?.default === 1)) continue;
            const pick = (!manual && ofType.length > 1 ? ofType.find((x) => streamOf(x).disposition?.attached_pic !== 1) : undefined)
                || (mp4 ? ofType.find((x) => !isMp4Cover(streamOf(x))) : undefined);
            if (pick) out[out.indexOf(pick)] = flagged(pick, { default: 1 });
        }
        // A .webm stores default and forced on every track and, on a subtitle, one WebVTT kind as its codec (D_WEBVTT/CAPTIONS, else DESCRIPTIONS, else
        // METADATA): every other flag reads back 0, and of two kinds the first alone (measured 2026-12-02 on jellyfin 8.1.2, each flag written on video,
        // audio and a webvtt subtitle and copied once more).
        if (String(container || '').toLowerCase() === 'webm') {
            return out.map((x) => {
                const d = streamOf(x).disposition || {};
                const kind = codecTypeOf(streamOf(x)) === 'subtitle' ? ['captions', 'descriptions', 'metadata'].find((k) => d[k] === 1) : undefined;
                const gone = Object.keys(d).filter((k) => d[k] === 1 && k !== 'default' && k !== 'forced' && k !== kind);
                return gone.length ? flagged(x, Object.fromEntries(gone.map((k) => [k, 0]))) : x;
            });
        }
        // Matroska stores no captions flag: ffmpeg writes none into a .mkv, and a .webm's captions kind (D_WEBVTT/CAPTIONS) - or the same track an mkvmerge
        // remux kept in a .mkv - copied into one becomes plain D_WEBVTT/SUBTITLES, reading back 0 (measured on jellyfin-ffmpeg 8.1.2). An mp4 SDH track carries
        // hearing_impaired beside it, which is kept; a captions-only one the write restates (captionsRestate, its source index in `restated`) reads back
        // hearing_impaired.
        if (!mp4) {
            return out.map((x) => (streamOf(x).disposition?.captions === 1
                ? flagged(x, { captions: 0, ...(restated.has(streamOf(x).index) ? { hearing_impaired: 1 } : {}) }) : x));
        }
        // The mov muxer writes every video stream but a cover as an ordinary track, read back with no attached_pic, still_image or timed_thumbnails flag
        // (attached_pic+default, attached_pic+timed_thumbnails - a QuickTime chapter-image track - still_image and timed_thumbnails alike, in mjpeg and png),
        // so there only an image codec still reads as cover art. It stores no original flag either: a copied one and a +original write both read back 0
        // (audio and subtitle, mp4, m4v and mov; measured 2026-12-02 on jellyfin 8.1.2), so the role survives only as a title keyword. A .mov, which the mov
        // muxer writes (no -f mp4), stores no role flag at all, since only its MP4 mode writes the box that carries them: forced, comment, hearing_impaired,
        // captions, visual_impaired, descriptions and dub written on audio and subtitle read back 0 from .mov, and 1 from .mp4 and from .m4v and .m4a under
        // -f mp4 (measured 2026-12-02 on jellyfin 8.1.2).
        const lost = String(container || '').toLowerCase() === 'mov' ? MOV_UNSTORED_ROLES : ['original'];
        return out.map((x) => {
            const d = streamOf(x).disposition || {};
            const cover = codecTypeOf(streamOf(x)) === 'video' && !isMp4Cover(streamOf(x)) && COVER_FLAGS.some((k) => d[k] === 1);
            const roles = lost.filter((k) => d[k] === 1);
            if (!cover && !roles.length) return x;
            return flagged(x, { ...(cover ? Object.fromEntries(COVER_FLAGS.map((k) => [k, 0])) : {}), ...Object.fromEntries(roles.map((k) => [k, 0])) });
        });
    };
    // -=-=-= captionsRestate  [all five] =-=-=-
    // A subtitle whose SDH role is the captions flag alone - a .webm's captions kind, or that track as an mkvmerge remux kept it in a .mkv - comes out of any
    // write into Matroska plain, as Matroska stores no captions flag (readBackDispositions): a remux read back plain while Expected results said sdh, the role
    // lost for good once remove_source took the sidecar (measured on 8.1.2). So each plugin's Matroska write restates it as hearing_impaired, the flag
    // Matroska stores, as tag_disposition's promotion does. Only a write the plugin makes for its own reasons carries it; one it would not otherwise make
    // keeps the file as it is, the flag still in it. `subs` are the write's subtitles in output order, `at` each one's -disposition:s: ordinal (its place in
    // `subs` by default), `args` the write's own arguments with every -disposition it makes already in them, and `tag` the setting that names the target
    // container, where one does. Returns those args with the restatement in, a ☐ line per track, and `restated`, the source indices readBackDispositions
    // then reads back as hearing_impaired.
    // ffmpeg writes only a stream's LAST -disposition, whichever specifier names it: 8.1.2 warns "Multiple -disposition options specified" and a
    // +hearing_impaired ahead of a +comment on one subtitle read back comment alone (measured). So the restatement never adds a second option: it goes into
    // the write's own one for the subtitle (+comment+hearing_impaired, read back as both), and is judged by the flags that option leaves the track - a
    // whole set as written, else the track's own with its +flags and without its -flags. A whole set decides the roles: sub_worker's retag and import
    // write one from the sidecar name, an SDH name as hearing_impaired, never captions. But its duplicate fold unions the copies' own flags, and
    // captions+forced into Matroska read back forced alone, the SDH role lost with no line; captions+forced+hearing_impaired read back forced and
    // hearing_impaired (measured on 8.1.2) - so a set naming captions takes hearing_impaired too. A write naming hearing_impaired is left to it. Every
    // plugin writes a subtitle's flags as -disposition:s:N, the one form read here; stream_ordering's -disposition:0 pin is never written beside a
    // restatement.
    const captionsRestate = (container, subs, args = '', at = (s, k) => k, tag = '') => {
        const out = { args: String(args || ''), log: '', restated: new Set() };
        if (!isMatroskaFamily(container) || String(container || '').toLowerCase() === 'webm') return out;
        subs.forEach((s, k) => {
            const ord = at(s, k);
            // The write's own option for this slot, outside every quoted value: the last one, the one ffmpeg writes.
            const opt = new RegExp(`"[^"]*"|(?:^|\\s)-disposition:s:${ord}\\s+(\\S+)`, 'g');
            let own = null;
            for (let m = opt.exec(out.args); m; m = opt.exec(out.args)) if (m[1] !== undefined) own = m;
            const value = own ? own[1] : '';
            const whole = !!own && !/^[+-]/.test(value);
            const sets = (f) => new RegExp(`(^|\\+)${f}([+-]|$)`).test(value);
            const captions = (whole ? sets('captions') : s.disposition?.captions === 1 || sets('captions')) && !/-captions([+-]|$)/.test(value);
            if (!captions || /(^|[+-])hearing_impaired([+-]|$)/.test(value) || (!whole && s.disposition?.hearing_impaired === 1)) return;
            const end = own ? own.index + own[0].length : -1;
            out.args = own ? `${out.args.slice(0, end)}+hearing_impaired${out.args.slice(end)}` : `${out.args} -disposition:s:${ord} +hearing_impaired`;
            out.log += `☐${streamTag(s.index)}${tag} Set disposition (subtitle) hearing_impaired from the captions flag - Matroska stores no captions flag, so`
                + ' the SDH role would be lost\n';
            out.restated.add(s.index);
        });
        return out;
    };
    // ===== END SHARED: read-back dispositions =====
    // ===== SHARED [audio_clean, stream_ordering, sub_worker]: matroska cover keep =====
    // -=-=-= matroskaCovers (+ its staging, -attach and log helpers)  [audio_clean, stream_ordering, sub_worker] =-=-=-
    // A Matroska cover is an image attachment the demuxer reports as an attached_pic video stream (for an image/gif, image/jpeg, image/png or image/tiff
    // mimetype, and image/webp in jellyfin-ffmpeg 8.1.2 - any other image is an ordinary attachment that -map 0 copies byte-identical), and a -map 0 -c copy
    // writes it back as a one-frame video track (V_MJPEG; V_MS/VFW/FOURCC for png, V_QUICKTIME for gif) that has lost attached_pic and probes at 30000/1,
    // with -disposition attached_pic or without - bar a webp one, which the muxer refuses as a track ('No bmp codec tag found for codec webp', exit 234).
    // Only -attach writes an attachment, and it reads a FILE, so a remux these plugins make for another reason copies each cover's bytes out first, leaves
    // the stream out of its map and attaches the file again. The cover is never itself a reason to remux, and one that cannot be attached again is copied as
    // a video track instead, with a line, never a failed file. A track a plain copy made of a cover keeps the attachment's mimetype tag (see isCoverArt), so
    // it is found too: the next remux that can stage it turns it back into an attachment. A cover is dropped only where it cannot be a track - its picture
    // does not read as an image, or Matroska stores no track of its codec (see stageMatroskaCovers) - and every cover on .webm, which stores neither.
    const COVER_EXT_BY_CODEC = { mjpeg: 'jpg', png: 'png', gif: 'gif', tiff: 'tiff', webp: 'webp' };
    const COVER_MIME_BY_CODEC = { mjpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', tiff: 'image/tiff', webp: 'image/webp' };
    // Whether codec is a key of those two tables: a codec name is the file's own text, and an object lookup alone reads 'constructor' as one.
    const isCoverCodec = (codec) => Object.prototype.hasOwnProperty.call(COVER_EXT_BY_CODEC, codec);
    // The cover codecs Matroska writes as a video track (above).
    const COVER_TRACK_CODECS = ['mjpeg', 'png', 'gif', 'tiff'];
    const matroskaCovers = (container, streams) => (isMatroskaFamily(container) ? (streams || []).filter((s) => codecTypeOf(s) === 'video'
        && (s.disposition?.attached_pic === 1 || (isCoverCodec(codecNameOf(s)) && /^image\//i.test(getTagCI(s.tags, 'mimetype'))))) : []);
    // This job's work directory. Tdarr hands a classic plugin a cacheFilePath inside its tdarr-workDir2-<jobId> folder (a Flow, inside a per-run
    // subfolder of it), creates the folder before any plugin runs, and deletes it recursively once no job holds the id - the server's cache cleaner every
    // 60 s, an unmapped node's own every 20 s, on the third sighting - or on a skip or reset verdict. A staged retry or review resumes the SAME folder,
    // possibly on another node, which is why every staged file is unlinked and copied out again on each pass. '' for any other path: a file left in the
    // cache root is cleaned by nobody, and one left beside the video is read by a media server.
    const coverWorkDir = (otherArgs) => {
        const dir = require('path').dirname(String(otherArgs?.cacheFilePath || '.'));
        return /(^|[\\/])tdarr-workDir2-[^\\/]+([\\/]|$)/.test(dir) ? dir : '';
    };
    // The copy-out reads as little of the file as it can, since the demuxer stops only once every used stream has refused a packet and a one-packet stream
    // never does: from the start, ffmpeg reads the whole file (1.1 GB measured). -sseof -1 re-queues every attached picture (a seek does), so an
    // attached_pic cover arrives first and about 3 MB is read - when the file has Cues; a cue-less or truncated file is read whole all the same. A track's
    // only packet sits in the first cluster, after any attachments, so a cover track, and an attached_pic cover whose seek run failed, are read through
    // ffmpeg's subfile protocol capped at COVER_BOUNDED_READ_BYTES (a cap that cuts the attachments fails the run, exit 251; 151 MB of fonts ahead of the
    // first cluster measured). An mkvpropedit-appended cover sits past any cap, which is why the seek run goes first. Each run is killed with SIGKILL:
    // ffmpeg ignores one SIGTERM once it has started, reads on to the end and exits 255. -c copy -f rawvideo writes the packet verbatim (the image2 muxer
    // rewrites a gif); -copyinkf keeps a packet not flagged key (a gif track's). Fixed names keep a classic pass that repeats its predecessor's arguments
    // visible to Tdarr's identical-arguments guard.
    const COVER_SEEK_TIMEOUT_MS = 10000;
    const COVER_BOUNDED_READ_BYTES = 268435456;
    const COVER_BOUNDED_TIMEOUT_MS = 60000;
    const copyCoversOut = (items, inputPath, otherArgs, seek) => {
        const fs = require('fs');
        const res = [];
        const go = items.filter((it) => {
            try { fs.unlinkSync(it.file); } catch (e) { if (e.code !== 'ENOENT') { res.push({ it, why: 'stage' }); return false; } }
            return true;
        });
        if (!go.length) return res;
        const input = seek ? inputPath : `subfile,,start,0,end,${COVER_BOUNDED_READ_BYTES},,:${inputPath}`;
        const args = ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...(seek ? ['-sseof', '-1'] : []), '-i', input];
        for (const it of go) args.push('-map', `0:${it.s.index}`, '-c', 'copy', '-copyinkf', '-frames:v', '1', '-f', 'rawvideo', it.file);
        let r = null;
        try {
            r = require('child_process').spawnSync(ffmpegPathOf(otherArgs), args, { stdio: 'ignore', killSignal: 'SIGKILL',
                timeout: seek ? COVER_SEEK_TIMEOUT_MS : COVER_BOUNDED_TIMEOUT_MS });
        } catch (e) { /* read as a failed copy below */ }
        const timedOut = r?.error?.code === 'ETIMEDOUT';
        const detail = typeof r?.status === 'number' ? `exit ${r.status}` : String(r?.error?.code || r?.signal || 'not run');
        // Only a copy that exited 0 with a non-empty file is attached: an -attach of a missing or empty file takes the whole remux down (exit 254, 183).
        for (const it of go) {
            let size = 0;
            try { size = fs.statSync(it.file).size; } catch (e) { /* not written */ }
            if (r?.status === 0 && size > 0) res.push({ it });
            else res.push({ it, why: timedOut ? 'timeout' : 'extract', detail: timedOut ? '' : (r?.status === 0 ? 'nothing written' : detail) });
        }
        return res;
    };
    // Stages the covers of a Matroska-family remux: `kept` are attached again (matroskaCoverArgs), `asTrack` (every other cover, copied as a video track -
    // `track` says it was one already) and `dropped` carry the reason, and `leaveOut` is every input stream the map must leave out. No ownership test on the
    // folder: on a CIFS or root-squashed NFS cache every file reads as the mount's owner, and a retry may resume on another node; lstat refuses a symlink, and
    // anyone who can write the work directory can already replace the cache file Tdarr promotes. .webm stores no attachments (its muxer ignores -attach), and
    // its muxer refuses an image track (only VP8/VP9/AV1 video; exit 234, jellyfin 8.1.2), so there every cover is dropped.
    const stageMatroskaCovers = (container, covers, inputPath, otherArgs, streams) => {
        const path = require('path');
        const fs = require('fs');
        const res = { kept: [], dropped: [], asTrack: [], leaveOut: [] };
        // An attached picture that does not parse as its mimetype's codec (a PNG or WebP labelled image/jpeg, a truncated JPEG)
        // probes at 0x0, and copied as a track it takes the whole Matroska mux down ('dimensions not set', exit 234; measured
        // 2026-12-02 on jellyfin 8.1.2), so only one with dimensions can stay a track; the other is dropped for that reason. A
        // cover in a codec Matroska stores no track of (COVER_TRACK_CODECS) is dropped too, its line naming both reasons.
        const fail = (it, why, detail = '') => {
            const codec = codecNameOf(it.s);
            if (why === 'webm') res.dropped.push({ s: it.s, why, detail });
            else if (!COVER_TRACK_CODECS.includes(codec)) res.dropped.push({ s: it.s, why, detail, noTrack: codec || 'unknown' });
            else if (it.track || (Number(it.s.width) > 0 && Number(it.s.height) > 0)) res.asTrack.push({ s: it.s, why, detail, track: it.track });
            else res.dropped.push({ s: it.s, why: 'unreadable', detail: '' });
        };
        const dir = coverWorkDir(otherArgs);
        const stageDir = dir ? `${dir}/awk_cover` : '';
        const todo = covers.map((s) => {
            const codec = codecNameOf(s);
            const ext = isCoverCodec(codec) ? COVER_EXT_BY_CODEC[codec] : 'img';
            const base = `awk_cover_s${s.index}.${ext}`;
            const mime = String(getTagCI(s.tags, 'mimetype') || '');
            return { s, base, track: s.disposition?.attached_pic !== 1, file: stageDir ? `${stageDir}/${base}` : '',
                mime: /^image\/[\w.+-]+$/i.test(mime) ? mime : (isCoverCodec(codec) ? COVER_MIME_BY_CODEC[codec] : 'image/jpeg'),
                name: String(getTagCI(s.tags, 'filename') || '') || `cover.${ext}`, title: String(getTagCI(s.tags, 'title') || '') };
        }).filter((it) => {
            const why = String(container).toLowerCase() === 'webm' ? 'webm' : (!dir ? 'nowork' : (!pathIsPresetSafe(it.file) ? 'unsafe'
                : ((streams || []).some((x) => x !== it.s && String(getTagCI(x.tags, 'filename')).toLowerCase() === it.base) ? 'name' : '')));
            if (why) fail(it, why, why === 'nowork' ? logSafe(otherArgs?.cacheFilePath ? path.dirname(String(otherArgs.cacheFilePath)) : 'none') : '');
            return !why;
        });
        if (todo.length) {
            try { fs.mkdirSync(stageDir); } catch (e) { /* EEXIST from an earlier pass of this job; anything else fails the lstat */ }
            let usable = false;
            try { usable = fs.lstatSync(stageDir).isDirectory(); } catch (e) { /* missing */ }
            if (!usable) todo.forEach((it) => fail(it, 'stage'));
            else {
                const seekRun = copyCoversOut(todo.filter((it) => !it.track), inputPath, otherArgs, true);
                const retry = seekRun.filter((r) => r.why && r.why !== 'stage').map((r) => r.it);
                const boundedRun = copyCoversOut([...todo.filter((it) => it.track), ...retry], inputPath, otherArgs, false);
                for (const r of [...seekRun.filter((x) => !x.why || x.why === 'stage'), ...boundedRun]) {
                    if (r.why) fail(r.it, r.why, r.detail);
                    else res.kept.push(r.it);
                }
            }
        }
        res.kept.sort((a, b) => a.s.index - b.s.index);
        res.leaveOut = [...res.kept.map((it) => it.s), ...res.dropped.map((d) => d.s)];
        return res;
    };
    // The output-side arguments that attach the kept covers again. Each is addressed by the name -attach gives it - the text after the last '/' of its
    // path on every platform (ffmpeg_mux_init.c), which is why the staged path is joined with '/' and passed verbatim (a backslash is a filename character
    // on POSIX) - so no count of the attachments mapped ahead of it can be off: a wrong t:N index tags a FONT and leaves the cover without a mimetype
    // (measured, exit 234). The m: value is read up to the next ':' with quotes and backslashes as escapes and compared exactly (fftools/cmdutils.c
    // stream_specifier_parse/match), so the staged base must never hold one - why it is awk_cover_s<index>.<ext>, not the cover's own name. The writes
    // apply in order, and every filename write comes last: one made first renames the stream before its mimetype write can find it.
    const matroskaCoverArgs = (kept) => {
        const at = (it) => ` -metadata:s:m:filename:${it.base}`;
        return kept.map((it) => ` -attach "${it.file}"`).join('')
            + kept.map((it) => `${at(it)} "mimetype=${escMeta(it.mime)}"${it.title ? `${at(it)} "title=${escMeta(it.title)}"` : ''}`).join('')
            + kept.map((it) => `${at(it)} "filename=${escMeta(it.name)}"`).join('');
    };
    // A kept cover as the next pass reads it back. Measured 2026-12-02 on jellyfin 8.1.2 (jpeg, png, gif and tiff; fonts before, between and after it; one
    // cover and two; mkvmerge- and mkvpropedit-written): its picture comes back byte-identical, with its filename, mimetype and description as escMeta writes
    // them (a double quote becomes ', a backslash /, <io> (io), a control character a space - the keep line names a changed one), read back as attached_pic
    // after every track and every copied attachment, in -attach order.
    const keptCoverStream = (it) => ({ ...it.s, disposition: { attached_pic: 1 },
        tags: { filename: escMeta(it.name), mimetype: escMeta(it.mime), ...(it.title ? { title: escMeta(it.title) } : {}) } });
    const COVER_LOST_WHY = {
        webm: '.webm stores no attachments, and its muxer refuses an image track',
        nowork: 'Tdarr\'s cache path is not inside a tdarr-workDir2- job folder, so there is nowhere to stage it for -attach',
        unsafe: 'the work directory\'s path holds a character a preset cannot carry',
        name: 'its staging name is already an attachment\'s in this file',
        unreadable: 'its picture does not read as the image its mimetype names, and as a track it would fail the whole remux',
        stage: 'the work directory has no usable awk_cover folder to stage it in',
        extract: 'ffmpeg could not copy it out to attach it again',
        timeout: `copying it out was stopped after ${COVER_BOUNDED_TIMEOUT_MS / 1000} s`,
    };
    // Where Matroska reads a cover copied as a track (stageMatroskaCovers' asTrack) back: after the tracks ahead of it in the command and before every
    // attachment, since the demuxer reports every track first - so an attached one that -map 0 copies from among the attachments comes back ahead of them
    // (measured 2026-12-02 on jellyfin 8.1.2: font then cover in, cover then font out). `list` is an Expected results list in command order.
    const coverTracksAsRead = (list, asTrack, streamOf = (x) => x) => {
        const moved = new Set(asTrack.map((d) => d.s.index));
        const out = [];
        for (const x of list) {
            let at = out.length;
            while (moved.has(streamOf(x).index) && at > 0 && codecTypeOf(streamOf(out[at - 1])) === 'attachment') at -= 1;
            out.splice(at, 0, x);
        }
        return out;
    };
    const coverShownName = (it) => (logSafe(escMeta(it.name)) === logSafe(it.name) ? logSafe(it.name)
        : `${logSafe(it.name)}, written as ${logSafe(escMeta(it.name))}`);
    const matroskaCoverLog = (staged) => staged.kept.map((it) => `☐${streamTag(it.s.index)} ${it.track ? 'Turning the cover-art track back into'
        : 'Copying out the cover art to keep it as'} an attachment (${coverShownName(it)}) - read back after every track and attachment\n`).join('')
        + [...staged.dropped.map((d) => ['Cover art dropped', d]), ...staged.asTrack.map((d) => [d.track ? 'The cover-art track stays a video track'
            : 'Cover art kept as a video track until a later remux can attach it again', d])]
            .map(([what, d]) => `☒${streamTag(d.s.index)} ${what} - ${d.noTrack ? `Matroska stores no ${d.noTrack} picture as a video track, and ` : ''}`
                + `${COVER_LOST_WHY[d.why]}${d.detail ? ` (${d.detail})` : ''}\n`).join('');
    // ===== END SHARED: matroska cover keep =====
    // ===== SHARED [audio_clean, stream_ordering, sub_worker, video_clean]: mp4 uncopyable streams =====
    // -=-=-= isUnidentifiedStream / mp4UncopyableStreams (+ mp4LostData, mp4UncopyableLog)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // A stream ffmpeg cannot identify at all: ffprobe omits its codec_type (an MPEG-TS private-section PID, stream_type 0x05, as DVB recordings carry), and
    // ffmpeg refuses any map of it, -map 0 included ("Cannot map stream ... unsupported type", exit 234 on jellyfin 8.1.2; -map 0 -map -0:N exits 0), so a
    // remux keeping it fails on every requeue, in any container. clean_and_remux removes it; a run without that meets it here.
    const isUnidentifiedStream = (s) => !['video', 'audio', 'subtitle', 'attachment', 'data'].includes(codecTypeOf(s));
    // The streams a -c copy cannot carry as they are, which each remux here leaves out of its map: in every container a stream ffmpeg cannot identify, and two
    // data streams of the mp4 family. One is a stream ffprobe names no codec for (UNNAMED_CODECS, defined further down but set before any call reaches this) -
    // in practice a camera's tmcd timecode track - in every output of the mp4 muxer (mp4, and m4v, m4a, m4b, f4v and ismv under -f mp4): it refuses it outright
    // ("Could not find tag for codec none", exit 234 on jellyfin 8.1.2, into each) and takes the whole command down, so a -map 0 copy of such a file fails on
    // every requeue. Its timecode survives where the muxer rebuilds it (isMp4RebuiltTimecode). mov copies the track as-is and is left alone. The other is the
    // chapter track, in mov too, which the muxer always rebuilds from the chapters (see isMp4ChapterTrack). clean_and_remux removes every such stream the muxer
    // would not put back, so in the designed stack only a run without it meets a lost one. The log line names each stream left out and says what carries over.
    const mp4UncopyableStreams = (container, streams) => {
        const c = String(container || '').toLowerCase();
        const noCodec = (s) => ['mp4', 'm4v', 'm4a', 'm4b', 'f4v', 'ismv'].includes(c) && codecTypeOf(s) === 'data' && UNNAMED_CODECS.includes(codecNameOf(s));
        return (streams || []).filter((s) => isUnidentifiedStream(s) || noCodec(s) || (isMp4Family(c) && isMp4ChapterTrack(s)));
    };
    // The dropped streams whose data really leaves the output - all of them but a track the muxer rebuilds - so an Expected results line never promises one.
    // `kept` is what the output maps (see isMp4RebuiltTimecode); a tmcd carrying the timecode of a video the muxer cannot time is lost for that reason
    // (mp4OverfastFor), and one lost while the muxer still writes others is one past its one-per-video count.
    const mp4LostData = (dropped, kept) => dropped.filter((s) => !isMp4ChapterTrack(s) && !isMp4RebuiltTimecode(s, kept));
    const mp4UncopyableLog = (container, dropped, kept) => dropped.map((s) => {
        if (isUnidentifiedStream(s)) {
            return `☐${streamTag(s.index)} Leaving out a stream ffmpeg cannot identify - it cannot be copied (${codecTypeOf(s) || 'unknown'}-`
                + `${codecNameOf(s) || 'none'})\n`;
        }
        if (!mp4LostData([s], kept).length) return mp4RebuiltLine(s, container);
        const tmcd = String(s.codec_tag_string || '').toLowerCase() === 'tmcd';
        const what = tmcd ? 'tmcd timecode' : 'unidentified data';
        const fast = mp4OverfastFor(s, kept);
        const why = fast ? `the muxer cannot time one for a video ${fast.rateUpTo ? 'that can run ' : ''}above ${MP4_TMCD_MAX_FPS} fps`
            : mp4TimecodeCount(kept) ? 'the muxer rebuilds only one per video the output keeps' : 'the file has no timecode the muxer can rebuild it from';
        return `☐${streamTag(s.index)} Leaving out the ${what} track - .${String(container).toLowerCase()} cannot copy a stream with no codec`
            + `${tmcd ? `, and ${why}, so it is lost` : ''}\n`;
    }).join('');
    // ===== END SHARED: mp4 uncopyable streams =====
    // ===== SHARED [audio_clean, stream_ordering, sub_worker, video_clean]: output muxer =====
    // -=-=-= OUTPUT_MUXER_BY_EXT (+ outputMuxerArg, noMuxerSkipLine)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // These four plugins write back into the source's own extension, and ffmpeg picks the muxer from the extension alone - which is wrong, or impossible, for
    // some extensions they accept (measured on jellyfin 7.1.4). .m4v and .m4a select the ipod muxer, which refuses HEVC, AV1, E-AC-3 and Opus, even on a
    // stream copy (exit 234); the mp4 muxer takes all of them into the same filename with identical iTunes tags and cover art, only major_brand moving to
    // isom. So does .m4b, and .f4v and .ismv, whose own f4v and ismv muxers refuse AV1, AC-3, E-AC-3, Opus and FLAC on a copy and an encode alike, the f4v
    // muxer HEVC, ALAC and mov_text too: through -f mp4 every one of those reads back from all three (jellyfin 8.1.2, 2026-12-09). .tp/.trp/.tod and .divx
    // have no muxer by extension at all but are plain MPEG-TS and AVI, and .mk3d is Matroska: -f matroska writes it byte for byte as the same file named .mkv
    // (measured on jellyfin 8.1.2 under -fflags +bitexact; without it every write draws its own segment UID, .mkv or .mk3d), and its stereo mode, covers,
    // chapters, tags and flags read back as from the .mkv. A null entry has no -f that serves it: .m2p/.vro/.mod/.evo (-f vob) and .dat (-f mpeg) take native
    // DVD content but refuse a copied AAC track, so such a file is left for clean_and_remux to remux instead. .m2v is the raw mpeg2video muxer, which takes
    // only MPEG-2 video (an H.264, HEVC or AV1 write-back fails), and no muxer takes .mpv at all. .rm's muxer exits 0 but writes every video as an RV20
    // stream (RV10 for rv10) that no longer decodes - a copy of rv10, rv20 or H.264 and an HEVC encode all decoded 0 frames - so a write-back would replace
    // the file with one whose picture is gone (an audio-only .ra writes back whole, so it has no row); .rmvb, .ogm, .qt, .3gpp, .wm, .mpe, .dvr-ms, .ogx and
    // .mpg2 have no muxer by extension (exit 234). awk-ffmpeg-test's muxmatrix mirrors this table (guarded by selftest_mirrors) and re-measures its rows.
    const OUTPUT_MUXER_BY_EXT = {
        m4v: 'mp4', m4a: 'mp4', m4b: 'mp4', f4v: 'mp4', ismv: 'mp4', tp: 'mpegts', trp: 'mpegts', tod: 'mpegts', divx: 'avi', mk3d: 'matroska', m2p: null,
        vro: null, mod: null, evo: null, dat: null, m2v: null, mpv: null, rm: null, rmvb: null, ogm: null, qt: null, '3gpp': null, wm: null, mpe: null,
        'dvr-ms': null, ogx: null, mpg2: null,
    };
    // The output-side -f a container needs: '' where ffmpeg's own pick by extension is right, null where no muxer can write the extension back at all.
    const outputMuxerArg = (container) => {
        const c = String(container || '').toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(OUTPUT_MUXER_BY_EXT, c)) return '';
        return OUTPUT_MUXER_BY_EXT[c] ? ` -f ${OUTPUT_MUXER_BY_EXT[c]}` : null;
    };
    const noMuxerSkipLine = (container) => `☒A .${container} file has no ffmpeg muxer that can write it back - left untouched; remux it to mkv or mp4 first`
        + ' (clean_and_remux does that, or names any codec neither container stores)\n';
    // -=-=-= CONTAINER_REFUSES_COPY (+ OGG_HOLDS, MPEG_PS_HOLDS)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The cells where even a STREAM COPY back into the same container is refused: the muxer has no way to store the codec at all, so it refuses at header
    // write whatever tag the stream carries (measured on jellyfin-ffmpeg 8.1.2, 2026-12-02). Only another tool writes such a
    // file - an AV1 .mov the mp4 muxer wrote, say - and a copy of its video back fails it on every requeue with nothing but ffmpeg's message (exit 234;
    // 255 from .wtv and .mxf). H.264 is no .wtv cell: a .wtv's own H.264 copies back whole, and only an avcC stream from another container is refused.
    // video_clean's CONTAINER_REFUSES_VIDEO holds these cells and more that fail only an ENCODE: avi/asf/wmv write whatever fourcc the stream carries, so an
    // encode with none is refused or reads back as rawvideo while a copy that keeps the source's working tag muxes and reads back fine; and the MPEG-PS/TS AV1
    // cells cannot be reached by a copy, since a source those muxers cannot carry never probes as av1. The audio cells are AC-4 and MPEG-H 3D audio
    // (8.1.2, 2026-12-09, copies out of a real AC-4 .mp4, the ATSC 3.0 KDAF.ts and the corpus MPEG-H .mp4): the mp4 muxer (.m4v, .m4a, .m4b, .f4v and .ismv
    // through -f mp4), Matroska (.mk3d through -f matroska, .mka), 3gp and 3g2 refuse AC-4, which only .mov keeps, and 3gp and 3g2 refuse MPEG-H, which
    // mp4 and .mov keep. Matroska refuses MPEG-H too, but no Matroska source holds it: its demuxer names no codec id MPEG-H (or AC-4, whose cells
    // stand as the copy's measured verdict). awk-ffmpeg-test's muxmatrix mirrors this table too (WRITEBACK_COPY_REFUSES).
    const CONTAINER_REFUSES_COPY = {
        webm: ['hevc', 'h264'], mov: ['av1'], '3gp': ['hevc', 'av1', 'ac4', 'mpegh_3d_audio'], '3g2': ['hevc', 'av1', 'ac4', 'mpegh_3d_audio'],
        ogv: ['hevc', 'h264', 'av1'], ogg: ['hevc', 'h264', 'av1'], wtv: ['hevc'], mxf: ['hevc', 'av1'], mp4: ['ac4'], m4v: ['ac4'], m4a: ['ac4'],
        m4b: ['ac4'], f4v: ['ac4'], ismv: ['ac4'], mkv: ['ac4'], mk3d: ['ac4'], mka: ['ac4'],
    };
    // The .webm and Ogg muxers take only some codecs and refuse every other at header write, a copy included (exit 234): a .webm holds WEBM_HOLDS (unnamed
    // subtitle codec section), and Ogg OGG_HOLDS - Theora and VP8 video, Vorbis, Opus, FLAC and Speex audio, and no subtitle, attachment or data stream.
    // Measured on jellyfin-ffmpeg 8.1.2 (2026-12-07) by a copy of each: H.264, HEVC, MPEG-2, MPEG-4 and MJPEG video, TrueHD, DTS, AC-3, E-AC-3, AAC, MP3,
    // MP2, PCM and ALAC audio and SubRip, ASS, mov_text, PGS, DVD and DVB subtitles were refused by .webm, .ogg and .ogv alike; Theora, FLAC and a cover
    // picture by .webm, which keeps WebVTT and drops a font (webmAttachmentLossLines); VP9, AV1, WebVTT and a font by .ogg and .ogv. Speex, which no
    // encoder here writes, was copied off a shipped Ogg Speex cut. The Ogg Skeleton track ffmpeg2theora and Firefogg write by default reads as a data
    // stream with no codec at index 0, and both Ogg muxers refuse it, as the matroska and webm muxers refuse any data stream (2026-12-08). No Matroska
    // file presents one (a WebM metadata track reads back as a WebVTT subtitle), but an MP4 named .webm presents its tmcd timecode track, so WEBM_HOLDS
    // holds no data kind either. Beyond a data stream, only a file of another format named .webm or .ogv holds anything else, and every write that
    // copied it back failed. awk-ffmpeg-test's webmux and oggmux rows re-measure every cell (webmux:data off an ffmpeg-made tmcd track, oggmux:data off
    // a shipped Skeleton cut), held to both tables by selftest_mirrors (fmtprobe:webm-holds-measured, ogg-holds-measured).
    const OGG_HOLDS = { video: ['theora', 'vp8'], audio: ['vorbis', 'opus', 'flac', 'speex'], subtitle: [], attachment: [], data: [] };
    // The MPEG-PS muxers .mpg, .mpeg and .vob write through take audio only as MP1, MP2, MP3, DVD or big-endian PCM (a 24-bit DVD PCM copies back whole),
    // AC-3 and DTS, and no data stream ('Unsupported audio codec', 'Invalid media type data', exit 234): measured on 8.1.2 (2026-12-09) by a copy of AC-4,
    // AAC, E-AC-3, Opus, FLAC and MPEG-H (refused) and AC-3 and MP3 (kept) into each, and of the data stream of KDAF.mpg, an ATSC 3.0 recording named .mpg,
    // whose HEVC copies back whole.
    // Video and subtitles are not judged here. awk-ffmpeg-test's muxmatrix mirrors it (WRITEBACK_MPEG_PS_HOLDS) and holds it to its audio cells.
    const MPEG_PS_HOLDS = { audio: ['mp1', 'mp2', 'mp3', 'pcm_dvd', 'pcm_s16be', 'ac3', 'dts'], data: [] };
    // -=-=-= containerRefusesCopy (+ copyRefusedSkipLine)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    const containerRefusesCopy = (container, codec) => (Object.prototype.hasOwnProperty.call(CONTAINER_REFUSES_COPY, container)
        ? CONTAINER_REFUSES_COPY[container] : []).includes(codec);
    // The skip for a copy of `streams` back into `container` when it refuses one of them ('' when it refuses none) - a codec CONTAINER_REFUSES_COPY
    // lists, or a codec the container's holds leave out (any stream of a kind it holds none of, named or not: a font ffmpeg maps to no codec, an
    // Ogg Skeleton track) - tagged with that stream and `tag`, the input that asked for the copy. A codec COPY_LOSS_TAIL names ends its line as the
    // copy-loss skip does. A .webm's cover is no copy: every write-back plugin leaves it out there (matroskaCovers; video_clean drops every cover).
    // A file holding a subtitle ffmpeg cannot name is the unnamed-subtitle rule's (unnamedSubsRefused), whose stop names what else a .webm cannot
    // hold and the routes that keep it, which a remux does not: clean_and_remux refuses such a subtitle too. A data stream's line says the remux
    // must leave it out: a plain copy into mkv or mp4 refuses a codec-less one too (exit 234), and clean_and_remux removes it.
    const copyRefusedSkipLine = (container, streams, tag = '') => {
        const holds = unnamedSubsRefused(container, streams || []).length ? {} : container === 'webm' ? WEBM_HOLDS
            : ['ogg', 'ogv'].includes(container) ? OGG_HOLDS : ['mpg', 'mpeg', 'vob'].includes(container) ? MPEG_PS_HOLDS : {};
        const refused = (s) => {
            const h = holds[codecTypeOf(s)];
            if (containerRefusesCopy(container, codecNameOf(s))) return true;
            if (!Array.isArray(h) || (container === 'webm' && isCoverArt(s))) return false;
            return !h.length || (!!codecNameOf(s) && !h.includes(codecNameOf(s)));
        };
        const v = (streams || []).find(refused);
        if (!v) return '';
        const kind = { audio: 'audio', subtitle: 'subtitles', attachment: 'attachments', data: 'data streams' }[codecTypeOf(v)] || 'video';
        const what = codecNameOf(v) ? `${codecNameOf(v)} ${kind}` : kind;
        const leave = codecTypeOf(v) === 'data' ? ', leaving the data stream out' : '';
        const tail = Object.prototype.hasOwnProperty.call(COPY_LOSS_TAIL, codecNameOf(v)) ? COPY_LOSS_TAIL[codecNameOf(v)]
            : `remux it to mkv or mp4 first${leave} (clean_and_remux does that)`;
        return `☒${streamTag(v.index)}${tag} A .${container} file cannot hold ${what}, so even a lossless copy is refused - left untouched; ${tail}\n`;
    };
    // -=-=-= CONTAINER_LOSES_COPY (+ COPY_LOSS_TAIL)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The cells where a stream copy back into the same container SUCCEEDS and loses the stream: the MPEG-TS muxer has no stream type for the codec in the
    // packet mode the extension selects, writes it as private data with only a warning ("muxed as a private data stream and may not be recognized upon
    // reading") and exits 0, and the file reads back with that stream as bin_data while the video and every other track survive - so Tdarr accepts it and
    // no later pass has anything to do. Measured on jellyfin-ffmpeg 8.1.2 (2026-12-05) by a -c copy into each extension here (.tp, .trp and .tod through
    // -f mpegts, as the plugins write them) of each codec its MPEG-TS demuxer labels that a sample or encoder exists for, read back for codec and packets.
    // ffmpeg writes .m2ts in 192-byte Blu-ray mode and the rest in 188-byte DVB mode (DVB_MODE_EXTS), whatever the source's framing:
    // - AC-4 (real ATSC 3.0 and DVB captures) is lost in every extension, read back with no packet; a default stream_ordering reorder of two ATSC 3.0
    //   recordings left files with no audio at all. -copyinkf, -mpegts_flags system_b and -tag:a AC-4 keep none; MPEG-PS, mkv and mp4 refuse AC-4 (exit
    //   234; clean_and_remux's UNMUXABLE_ANYWHERE), and only .mov keeps it, through -copyinkf (the TS demuxer flags no AC-4 packet a keyframe).
    // - Blu-ray LPCM (pcm_bluray: a Canon C100 AVCHD .MTS, a Blu-ray .m2ts) and the Blu-ray subtitles (hdmv_pgs_subtitle: a DVB-framed .ts and a Blu-ray
    //   .m2ts; hdmv_text_subtitle, which no sample carries, as a Blu-ray PGS stream relabelled 0x92) have stream types only in Blu-ray mode, so .m2ts keeps
    //   them and every other extension loses them - a 720p video_clean downscale of the C100 file left it with no audio.
    // - AVS+ (cavs, a FATE capture) and Dirac (three real streams) keep their type in DVB mode and are lost only in .m2ts.
    // - JPEG 2000 (an 8.1.2 encode with its PMT relabelled to stream type 0x21 - no J2K-in-TS sample exists) and JPEG XS (FATE's codestream, relabelled
    //   0x32) have a stream type in neither mode and are lost in every extension; an LCEVC enhancement track (FATE's dual-track captures over H.264, HEVC
    //   and VVC) is lost in DVB mode, while .m2ts refuses it as a second video stream (exit 234).
    // Every other codec measured reads back as itself or is refused with ffmpeg's own error, bar the DVB guide and SCTE-35 cues, which keep their packets
    // under no name (DVB_COPY_UNNAMES), and the MVC view of a 3D stream, which no codec name picks out (isMvcDependentView). Not measured: AVS2 and AVS3
    // (stream types 0xd2 and 0xd4), which DVB mode writes under their own type and .m2ts as private data, but which no sample, encoder or decoder here
    // supplies to read back. awk-ffmpeg-test's format probe re-measures every cell (the copyloss:* rows), and selftest_mirrors holds this table,
    // DVB_COPY_UNNAMES and the MVC view's cells to them (fmtprobe:copy-loss).
    const CONTAINER_LOSES_COPY = {
        ts: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
        m2ts: ['ac4', 'cavs', 'dirac', 'jpeg2000', 'jpegxs'],
        mts: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
        m2t: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
        tp: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
        trp: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
        tod: ['ac4', 'pcm_bluray', 'hdmv_pgs_subtitle', 'hdmv_text_subtitle', 'jpeg2000', 'jpegxs', 'lcevc'],
    };
    // How each lost or refused codec's skip line ends (copyRefusedSkipLine reads it too): what does keep it and what the user can do, measured the same way
    // (a copy into mkv refuses Blu-ray LPCM, which clean_and_remux's remux to mkv converts to plain PCM instead - PCM_LOSSLESS_REMAP; MPEG-H, see
    // CONTAINER_REFUSES_COPY).
    const COPY_LOSS_TAIL = {
        ac4: 'only .mov keeps it', mpegh_3d_audio: 'mp4 keeps it - remux it to mp4 first (clean_and_remux container=mp4 does that)',
        pcm_bluray: 'remux it to mkv first - clean_and_remux does that, keeping it as plain PCM',
        hdmv_pgs_subtitle: 'mkv and .m2ts keep it - remux it to mkv first (clean_and_remux does that)',
        hdmv_text_subtitle: 'mkv and .m2ts keep it - remux it to mkv first (clean_and_remux does that)',
        cavs: 'a .ts and mkv keep it - remux it to mkv first (clean_and_remux does that)',
        dirac: 'a .ts, mkv and mp4 keep it - remux it to mkv first (clean_and_remux does that)',
        jpeg2000: 'mkv and mp4 keep it - remux it to mkv first (clean_and_remux does that)', jpegxs: 'mkv and mp4 refuse it too',
        lcevc: 'mkv loses it too and mp4 refuses it - only .mov keeps it',
    };
    // -=-=-= DVB_MODE_EXTS  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The extensions ffmpeg writes in 188-byte DVB mode (CONTAINER_LOSES_COPY), where a copy keeps none of the MVC view's packets (isMvcDependentView).
    const DVB_MODE_EXTS = ['ts', 'mts', 'm2t', 'tp', 'trp', 'tod'];
    // -=-=-= copyLostSkipLine  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The skip for a write into `container` that keeps the streams in `kept` as copies (any type; a stream the write removes or re-encodes is no copy) when
    // the copy would lose one of them - a listed codec, or in DVB mode the MVC view - tagged with that stream; '' when it loses none.
    const copyLostSkipLine = (container, kept) => {
        const listed = Object.prototype.hasOwnProperty.call(CONTAINER_LOSES_COPY, container) ? CONTAINER_LOSES_COPY[container] : [];
        const lost = (kept || []).find((s) => listed.includes(codecNameOf(s)) || (DVB_MODE_EXTS.includes(container) && isMvcDependentView(s)));
        if (!lost) return '';
        const [what, how, tail] = listed.includes(codecNameOf(lost))
            ? [`${codecNameOf(lost)} ${codecTypeOf(lost)}`, 'turns it into a data stream no player plays', COPY_LOSS_TAIL[codecNameOf(lost)]]
            : ['the MVC 3D second view', 'keeps none of its packets', '.m2ts, mkv and mp4 refuse it too'];
        return `☒${streamTag(lost.index)} ffmpeg cannot write ${what} back into a .${container} - the copy ${how} - left untouched; ${tail}\n`;
    };
    // -=-=-= DVB_COPY_UNNAMES (+ copyUnnamedLines)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The streams a DVB-mode copy keeps but writes as unnamed private data: a broadcast capture's DVB EIT programme guide (epg) and SCTE-35 cues (scte_35)
    // read back as bin_data with every packet (jellyfin-ffmpeg 8.1.2, 2026-12-05 and 2026-12-06, a DVB capture), while .m2ts, mkv, mp4 and mov refuse both
    // (exit 234). Neither Plex nor Jellyfin reads either stream, so the write goes ahead and says so.
    const DVB_COPY_UNNAMES = { epg: 'DVB programme guide', scte_35: 'SCTE-35 cue track' };
    // One line per such stream a write into `container` keeps as a copy, on the pass that writes; '' when it keeps none.
    const copyUnnamedLines = (container, kept) => (DVB_MODE_EXTS.includes(container) ? kept || [] : [])
        .filter((s) => Object.prototype.hasOwnProperty.call(DVB_COPY_UNNAMES, codecNameOf(s)))
        .map((s) => `☒${streamTag(s.index)} The ${DVB_COPY_UNNAMES[codecNameOf(s)]} becomes an unnamed data stream in the .${container} - mkv and mp4`
            + ' refuse it; clean_and_remux removes data streams\n').join('');
    // Stream s as the next pass reads it after such a write keeps it - unnamed bin_data - for an Expected results token.
    const dvbUnnamedReadBack = (container, s) => (DVB_MODE_EXTS.includes(container) && s
        && Object.prototype.hasOwnProperty.call(DVB_COPY_UNNAMES, codecNameOf(s)) ? { ...s, codec_name: 'bin_data' } : s);
    // -=-=-= webmAttachmentLossLines  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One line per attachment in `streams` (those a write maps) a .webm write loses: the webm muxer stores no attachment, ignoring one with a warning and
    // exiting 0 (a font, jellyfin-ffmpeg 8.1.2, 2026-12-05), and Expected results leave it out. A Matroska cover reads as a video stream, which the cover
    // handling says.
    const webmAttachmentLossLines = (container, streams) => (String(container || '').toLowerCase() !== 'webm' ? '' : (streams || [])
        .filter((s) => codecTypeOf(s) === 'attachment')
        .map((s) => `☒${streamTag(s.index)} The ${getTagCI(s.tags, 'filename') ? `${logSafe(getTagCI(s.tags, 'filename'), 64)} ` : ''}attachment is lost -`
            + ' .webm stores none; clean_and_remux moves the file to mkv, which keeps it\n').join(''));
    // -=-=-= coverFlagLossLines  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One line per video in `streams` (as a write maps them) whose cover flags an mp4-family write drops: the muxer writes it as an ordinary track
    // (readBackDispositions), so a QuickTime chapter-image track - attached_pic with timed_thumbnails, referenced by the chapter track - comes back a second
    // video track with neither flag and no chapter reference (MP4Box -ref chap, jellyfin-ffmpeg 8.1.2, 2026-12-05). A cover the muxer stores as a cover atom
    // (isMp4Cover) keeps its flag.
    const coverFlagLossLines = (container, streams) => (!isMp4Family(container) ? '' : (streams || [])
        .filter((s) => codecTypeOf(s) === 'video' && !isMp4Cover(s) && COVER_FLAGS.some((k) => s.disposition?.[k] === 1))
        .map((s) => {
            const flags = COVER_FLAGS.filter((k) => s.disposition?.[k] === 1);
            const what = flags.includes('timed_thumbnails') ? 'chapter-image' : flags.includes('still_image') ? 'still-image' : 'cover-art';
            return `☒${streamTag(s.index)} The ${what} track becomes an ordinary video track - the .${String(container).toLowerCase()} muxer keeps no`
                + ` ${flags.join(' or ')} flag${what === 'chapter-image' ? ' and no chapter reference' : ''}\n`;
        }).join(''));
    // -=-=-= mebxLossLines  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One line per Apple timed-metadata track (mebx: an iPhone .mov's location, orientation and camera tracks) a .mov write keeps in place but not in content:
    // the mov muxer has no sample description for it and writes dummy values ('Unknown hdlr_type for mebx'), so the track reads back tagged stts and no
    // reader can parse it (a real iPhone .mov, jellyfin-ffmpeg 8.1.2, 2026-12-05). An mp4 write leaves it out (mp4UncopyableStreams), and clean_and_remux's
    // move to mp4 or mkv removes data streams, each with a line.
    const mebxLossLines = (container, streams) => (String(container || '').toLowerCase() !== 'mov' ? '' : (streams || [])
        .filter((s) => codecTypeOf(s) === 'data' && String(s.codec_tag_string || '').trim().toLowerCase() === 'mebx')
        .map((s) => `☒${streamTag(s.index)} The Apple timed-metadata track (mebx) is written with dummy values - ffmpeg cannot write its sample`
            + ' description, so its metadata can no longer be read\n').join(''));
    // -=-=-= movDvLossLine  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One line per video stream movLosesDvBox flags in a write into `container`, '' when it flags none, on the pass that writes it; `act` names a write
    // that is not a remux. `streams` is the list the output maps, each written stream as the caller reads it. clean_and_remux's move to mp4 or mkv is
    // advised only where it helps. A stream whose only Dolby Vision signal is its fourcc has no box to lose, so its line says that instead, and a dvhe one
    // reads honestly once moved (hvc1 in mp4, no fourcc in Matroska). A record no copy keeps (dvRecordSurvivesCopy) is lost by any remux, so its line
    // is dvCopyLossLine's.
    const movDvLossLine = (container, streams, act = 'remux') => streams.filter((s) => movLosesDvBox(container, s)).map((s) => {
        const tag = String(s.codec_tag_string || '').toLowerCase().trim();
        if (!dvDeclared({ ...s, codec_tag_string: '' }, mediaInfoFor(s))) {
            return `☒${streamTag(s.index)} The video is tagged ${tag} but holds no Dolby Vision box${tag === 'dvhe' ? ' - run clean_and_remux first to move the'
                + ' file to mp4 or mkv, which drops the stale tag' : ''}\n`;
        }
        return `☒${streamTag(s.index)} Dolby Vision is lost in this ${act} - ${dvRecordSurvivesCopy(s) ? 'ffmpeg cannot write its box into a .mov; run'
            + ' clean_and_remux first to move the file to mp4 or mkv' : 'its record does not match the video\'s colour, so no ffmpeg copy keeps it'}\n`;
    }).join('');
    // -=-=-= ROLE_LOSS_WHY / roleLossLine  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One warning per stream a write takes role flags from (MOV_UNSTORED_ROLES names them all), worded as movDvLossLine: those readBackDispositions
    // reads back 0 on the output. Only two outputs store fewer than a source of their own kind can hold: a .mov the mp4 muxer wrote (-f mp4) holds
    // them all and the mov muxer stores none; a .webm mkvmerge wrote holds Matroska's flags, and ffmpeg's webm muxer keeps only default, forced and a
    // subtitle's one WebVTT kind (measured: a stream_ordering reorder of an mkvmerge --webm file dropped its commentary, original and
    // visual_impaired flags). So a forced subtitle that stops showing by itself, or a commentary read as a main track, is said.
    const ROLE_LOSS_WHY = { mov: ['ffmpeg writes no role flag into a .mov', 'mp4 or mkv'],
        webm: ['a .webm keeps only forced and, on a subtitle, one WebVTT kind', 'mkv'] };
    const roleLossLine = (container, streams, act = 'remux') => {
        const why = ROLE_LOSS_WHY[String(container || '').toLowerCase()];
        return why ? streams.map((s) => {
            const back = readBackDispositions(container, [s], true)[0].disposition || {};
            const lost = MOV_UNSTORED_ROLES.filter((k) => s.disposition?.[k] === 1 && back[k] !== 1);
            return lost.length ? `☒${streamTag(s.index)} Its ${lost.join(' and ')} flag${lost.length > 1 ? 's are' : ' is'} lost in this ${act} - ${why[0]};`
                + ` run clean_and_remux first to move the file to ${why[1]}\n` : '';
        }).join('') : '';
    };
    // -=-=-= stereoLossLine  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // One warning per video in `streams` (as an mp4-family write maps them) with a stereo 3D layout (stereoLayoutOf), which ffmpeg keeps through no such
    // write: an mp4 or m4v copy writes none, -strict unofficial an st3d box it reads back as unspecified beside the vexu box, and a .mov that box alone, an
    // encode alike (jellyfin-ffmpeg 8.1.2), so this is the last write that can say so. clean_and_remux says its own conversion's (guard_container_loss).
    const stereoLossLine = (container, streams, act = 'remux') => (!isMp4Family(container) ? '' : streams
        .filter((s) => codecTypeOf(s) === 'video' && !isCoverArt(s) && stereoLayoutOf(s))
        .map((s) => `☒${streamTag(s.index)} The video's stereo 3D layout (${logSafe(stereoLayoutOf(s))}) is lost in this ${act} - ffmpeg keeps none in the`
            + ` .${container} it writes, so players show both views as one flat picture; Matroska keeps it\n`).join(''));
    // -=-=-= dvCopyFourccArgs (+ dvCopyFourccLog)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The -tag:v args dvCopyFourcc asks for on `kept`, the streams the output writes in output order: each video is addressed by its place among the
    // output's video streams.
    const dvCopyFourccArgs = (container, kept) => kept.filter((s) => codecTypeOf(s) === 'video')
        .map((v, n) => (dvCopyFourcc(container, v) ? ` -tag:v:${n} ${dvCopyFourcc(container, v)}` : '')).join('');
    // One ☐ line per video the args retag.
    const dvCopyFourccLog = (container, kept) => kept.filter((s) => codecTypeOf(s) === 'video' && dvCopyFourcc(container, s))
        .map((s) => `☐${streamTag(s.index)} Tag video as ${dvCopyFourcc(container, s)} - a Profile 5 Dolby Vision record keeps its box in mp4 only under a`
            + ' Dolby Vision fourcc\n').join('');
    // ===== END SHARED: output muxer =====
    // ===== SHARED [sub_worker, video_clean]: marker persistence =====
    // -=-=-= markerPersists  [sub_worker, video_clean] =-=-=-
    // Can a container carry a GLOBAL awk_* marker back out of a mux? Matroska and its siblings store an arbitrary tag natively; the mp4 family keeps one only
    // because every mux that carries one adds -movflags use_metadata_tags (mp4TagPlan). The listed set is what was MEASURED to keep one on the production
    // build; an unlisted container is assumed marker-hostile whether or not its muxer happens to preserve a tag, because that is the fail-safe direction - it
    // costs a declined pass rather than one that can never converge. Some are not fixable at all: .3gp/.3g2 discard a custom global tag WITH the flag as well
    // as without, so no marker can exist in one. Both carriers keep the SOURCE container, so the answer is the source's; clean_and_remux always writes mkv or
    // mp4, which is the way out of a hostile one. The stake is the same wherever a marker records work: a pass that cannot remember what it did does it again,
    // and where the arguments come out identical Tdarr ERRORS the file as an infinite transcode loop rather than merely repeating the cost.
    const markerPersists = (container) => isMatroskaFamily(container) || isMp4Family(container);
    // ===== END SHARED: marker persistence =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: stream / language / preset helpers =====
    // -=-=-= mediaInfoFor (+ MEDIAINFO_KIND, idAgrees)  [all five] =-=-=-
    // The single join point between the two probes: the mediaInfo track whose StreamOrder equals the ffprobe index; undefined when absent. Deliberately
    // NOT memoised (unlike roleFieldsLower's WeakMap): the scan measures ~20 microseconds per file against a transcode measured in minutes. Bound to THIS
    // file: it joins against the closure's file.mediaInfo, so it - and every helper that reaches it (roleFieldsLower, resolveLang, resolveChannels, ...)
    // - is sound ONLY on streams from the same file.ffProbeData. Never feed it a FOREIGN stream list (e.g. otherArguments.originalLibraryFile's): it
    // would read THIS file's mediaInfo track at the foreign stream's index and silently answer about the wrong stream. Menu is excluded because it is
    // the one track kind whose StreamOrder is NOT a stream index: MediaInfo numbers an MPEG-TS program's Menu by PROGRAM ordinal ("0") while that
    // program's real tracks carry a two-part "0-0"/"0-1" that Number() turns into NaN - so on a single-program .ts the Menu is the only numeric match
    // and ffprobe stream 0 reads the Menu's fields. Its Language is a concatenated program list (" / en / en / en"), which makes an untagged track look
    // tagged and silences language_fill, and tag_language=strict then writes that string into the container where nothing can repair it (toCanonicalTag
    // passes it through unchanged). Measured on 6 of the corpus's MPEG-TS files; stream_ordering's DURATION_SIGNALS already guards the same way. Do NOT
    // "fix" this by joining on the last component of the two-part form - measured wrong on both a teletext capture and a multi-program mux.
    // A track MediaInfo gives no StreamOrder at all is joined by its place among the tracks of its kind instead: a multichannel AC-3 or AAC track an
    // ffmpeg-written AVI stores as WAVEFORMATEXTENSIBLE has none (mediainfo.js 0.2.0 on jellyfin-ffmpeg 8.1.2 files), and its language, held only in
    // the AVI's IAS tags, read as none. Only where nothing else can be meant: no track carries s's index, the file holds as many tracks of that kind as
    // ffprobe streams of s's type, every track of the kind that does carry a StreamOrder carries its own stream's index, and every one that does not
    // carries the id ffprobe gives its stream wherever both number it (idAgrees): mediainfo.js lists a DVD-format .mpg's tracks by stream id where ffprobe
    // orders them by first packet, so their places alone crossed two audio tracks (8.1.2).
    const MEDIAINFO_KIND = new Map([['video', 'Video'], ['audio', 'Audio'], ['subtitle', 'Text']]);
    // Whether MediaInfo's ID for track t names ffprobe's stream x, where both give one: a part of the ID ('189-128', '1502-888') equal to ffprobe's id or
    // to its low byte, the form an MPEG-PS id takes under its 0x100 start-code prefix (ffprobe 0x1e0, MediaInfo 224).
    const idAgrees = (t, x) => {
        const id = Number(x.id);
        const parts = String(t.ID ?? '').split('-').filter((p) => p !== '').map(Number);
        return x.id === undefined || !Number.isFinite(id) || !parts.length || parts.some((n) => n === id || n === (id & 0xff));
    };
    const mediaInfoFor = (s) => {
        const tracks = file?.mediaInfo?.track || [];
        const exact = tracks.find((t) => t['@type'] !== 'Menu' && Number(t.StreamOrder) === s.index);
        const kind = MEDIAINFO_KIND.get(codecTypeOf(s));
        if (exact || !kind) return exact;
        const kin = tracks.filter((t) => t['@type'] === kind);
        const peers = (file?.ffProbeData?.streams || []).filter((x) => codecTypeOf(x) === codecTypeOf(s));
        const at = peers.findIndex((x) => x.index === s.index);
        return at >= 0 && kin.length === peers.length
            && kin.every((t, i) => (t.StreamOrder === undefined ? idAgrees(t, peers[i]) : Number(t.StreamOrder) === peers[i].index)) ? kin[at] : undefined;
    };
    // -=-=-= resolveLang [all five] =-=-=-
    // ffprobe tags.language, else mediaInfo Language (files often tag one probe but not the other); '' when neither reports it - callers wanting a
    // placeholder use `resolveLang(s) || 'und'`. mediaInfo's is read through mediaInfoText: a tag of whitespace and control characters (a tab) reads as
    // none in ffprobe and reaches mediainfo.js as a base64 object, and read raw it threw and failed the file on every requeue.
    const resolveLang = (s) => { const t = (s.tags?.language || '').trim(); return (t || mediaInfoText(mediaInfoFor(s)?.Language)).trim().toLowerCase(); };
    // -=-=-= resolveStreamBitrate [all five] =-=-=-
    // ffprobe first, then mediaInfo: some formats hide per-stream bitrate from ffprobe (e.g. DTS-HD MA in MP4/M4V). mediaInfo order: measured BitRate,
    // declared BitRate_Nominal, then StreamSize*8/Duration - still a real measurement, far better than the codec-target estimate audioQuality falls back
    // to. Returns 0 only when truly unknown.
    const resolveStreamBitrate = (ffstream) => {
        const ffBitrate = Number(ffstream.bit_rate || 0);
        if (ffBitrate > 0) return ffBitrate;
        const mi = mediaInfoFor(ffstream);
        if (!mi) return 0;
        const measured = Number(mi.BitRate || 0) || Number(mi.BitRate_Nominal || 0);
        if (measured > 0) return measured;
        const size = Number(mi.StreamSize || 0);
        const dur = Number(mi.Duration || 0);
        if (size > 0 && dur > 0) {
            const bps = Math.round((size * 8) / dur);
            // clamp to a plausible audio range so a stray unit (ms Duration, etc.) or corrupt size can't inject garbage
            if (bps > 1000 && bps < 100000000) return bps;
        }
        return 0;
    };

    // -=-=-= resolveChannels (+ channelsFromLayout, resolveChannelLayout helpers) [all five] =-=-=-
    // Audio channel count, ffprobe first then fallbacks (mirrors resolveStreamBitrate): mediaInfo Channels, then a channel-layout string from either probe
    // - "5.1(side)" -> 6, "FL+FR+LFE" -> 3. Returns 0 only when no source reports it. resolveChannelLayout is that string, '' when neither probe has one.
    const channelsFromLayout = (layout) => {
        const s = String(layout || '').toLowerCase().trim();
        if (!s) return 0;
        if (s === 'mono') return 1;
        if (s === 'stereo' || s === 'downmix') return 2;
        if (s === 'quad') return 4;
        const m = s.match(/(\d+)\.(\d+)(?:\.(\d+))?/);              // "5.1"->6, "7.1(side)"->8, "7.1.4" Atmos -> 12 (front + LFE + height)
        if (m) return Number(m[1]) + Number(m[2]) + Number(m[3] || 0);
        // "FL+FR+FC+LFE" -> 4; drop MediaInfo ChannelPositions labels ("Front:", "Side:")
        const tokens = s.split(/[+\s,]+/).filter((t) => t && !t.endsWith(':'));
        return tokens.length > 1 ? tokens.length : 0;
    };
    const resolveChannelLayout = (s, mi = mediaInfoFor(s)) => String(s.channel_layout || mi?.ChannelLayout || mi?.ChannelPositions || '');
    const resolveChannels = (ffstream) => {
        const ff = Number(ffstream.channels || 0);
        if (ff > 0) return ff;
        const mi = mediaInfoFor(ffstream);
        const miChannels = Number(mi?.Channels || 0);
        if (miChannels > 0) return miChannels;
        return channelsFromLayout(resolveChannelLayout(ffstream, mi));
    };

    // -=-=-= enrichStream [all five] =-=-=-
    // Both-probe bitrate + channels enrichment; every summary and scoring call site uses it so logged tokens and the scoring path enrich identically.
    // The enriched .channels is NOT a drop-in for resolveChannels() in a numeric test: on a stream no probe can measure, resolveChannels returns 0 but the
    // `|| s.channels` fallback lands `undefined` here, and `undefined <= 0` is false - so any guard keying on 0 must call resolveChannels() itself.
    const enrichStream = (s) => ({ ...s, bit_rate: resolveStreamBitrate(s) || s.bit_rate, channels: resolveChannels(s) || s.channels });
    // -=-=-= is10Bit [all five] =-=-=-
    // 10-bit or deeper: raw sample depth / mediaInfo BitDepth >= 10, a p10le-p16be pixel format, or a 10-bit profile name. The pixel-format leg spans
    // 10-16 because it is the LAST resort and a 12/16-bit master read as 8-bit is the costliest miss; the profile leg stays 10-only because the deeper
    // profile names carry no depth digit ('Rext'), and matching them would call an 8-bit 4:4:4 file 10-bit. Single source for the 10bit token and
    // video_clean's re-encode depth decision.
    const is10Bit = (s, mi = mediaInfoFor(s)) => Number(s.bits_per_raw_sample || mi?.BitDepth || 0) >= 10
        || /p(1[0-6])(le|be)?$|1[0-6]le|1[0-6]be/.test((s.pix_fmt || '').toLowerCase()) || /10/.test((s.profile || '').toLowerCase());
    // -=-=-= FONT_EXTS + isFontMime [all five] =-=-=-
    // Embedded-font file extensions + a font-mimetype test. Read by summariseStream's [attach:...] token and isFontAttachment (clean_and_remux/sub_worker).
    const FONT_EXTS = ['ttf', 'otf', 'ttc', 'otc', 'pfb', 'pfa', 'woff', 'woff2', 'eot'];
    const isFontMime = (mime) => /font|truetype|opentype|sfnt/.test(mime);
    // -=-=-= attachmentNameParts [all five] =-=-=-
    // The three name-derived facts an attachment is classified by - its mimetype, its filename, and the extension taken off that filename - resolved once.
    // Three sites ask for them (summariseStream's [attach:...] token, isFontAttachment, and clean_and_remux's attachmentKind), and the extension rule is the
    // fragile part: a filename with NO dot must yield '' rather than the whole name, or every dotless attachment classifies as an extension of itself.
    const attachmentNameParts = (s) => {
        const mime = (s?.tags?.mimetype || '').trim().toLowerCase();
        const fname = (s?.tags?.filename || '').trim().toLowerCase();
        return { mime, fname, ext: fname.includes('.') ? fname.slice(fname.lastIndexOf('.') + 1) : '' };
    };
    // -=-=-= HDR_TRANSFERS [all five] =-=-=-
    // The HDR transfer curves - ffmpeg's two HDR color_trc enums (smpte2084 = PQ, arib-std-b67 = HLG) plus the MediaInfo spellings (pq, hlg). The single
    // source for every HDR-curve test.
    const HDR_TRANSFERS = ['smpte2084', 'arib-std-b67', 'pq', 'hlg'];
    // -=-=-= videoTransferOf (+ isHdrVideo) [all five] =-=-=-
    // A video stream's transfer curve from either probe (ffprobe's tag is routinely absent, or a loose bt2020-10, on a file mediaInfo reads as HDR10),
    // and whether the stream is HDR: an HDR curve, or ANY HDR format mediaInfo names (static HDR10 announces itself "SMPTE ST 2086"). It is the
    // summary's hdr token, so a gate that must treat a file as HDR whenever the log calls it hdr - video_clean's tonemap, sub_worker's SEI strip -
    // builds on it. A curve that names no HDR transfer over a bitstream mediaInfo reads as HLG or PQ (transfer_characteristics_Original) is a container
    // contradicting the bitstream, which jellyfin-ffmpeg 8.1.2 reports as the container states it, so the bitstream's curve is taken (measured: an HLG
    // HEVC copied with -color_trc bt709 read bt709, SDR; across a 137-file corpus all five plugins decided nothing else differently).
    const videoTransferOf = (s, mi = mediaInfoFor(s)) => {
        const read = (s.color_transfer || mi?.transfer_characteristics || '').toLowerCase().trim();
        const vui = String(mi?.transfer_characteristics_Original || '').toLowerCase().trim();
        return !HDR_TRANSFERS.includes(read) && HDR_TRANSFERS.includes(vui) ? vui : read;
    };
    const isHdrVideo = (s, mi = mediaInfoFor(s)) => HDR_TRANSFERS.includes(videoTransferOf(s, mi)) || !!String(mi?.HDR_Format || '').trim();
    // -=-=-= HDR10P_RE / VIVID_HDR_RE [all five] =-=-=-
    // Dynamic-HDR recognisers over a lowercased HDR_Format, split BY FORMAT because they differ downstream: HDR10+ has a lossless strip path
    // (hevc_metadata=remove_hdr10plus, HEVC only), HDR Vivid/CUVA has none. A bare '2094' suffices for HDR10+ (plain static HDR10 is ST 2086 only), and
    // production MediaInfo 23.07 spells Vivid 'HDR Vivid'. No union is composed here - every decision but video_clean's local isDynamicHdr wants a SINGLE
    // format. DV is recognised separately (isDolbyVisionVideo). Probe limit: production MediaInfo 23.07 reports no Video track at all for H.266/VVC, so a
    // VVC stream can never be recognised as dynamic HDR by any path here.
    const HDR10P_RE = /2094|hdr10\+|hdr10 plus/;
    const VIVID_HDR_RE = /hdr vivid|cuva/;
    // -=-=-= isDdEx [all five] =-=-=-
    // Dolby Surround EX: a rear-surround (6.1) channel matrix-folded into an ordinary 5.1 AC-3/E-AC-3 - strictly MORE than a plain 5.1 twin, still decodes
    // as plain 5.1. mediaInfo's Format_Settings_Mode is the flag's only home (ffprobe does not expose it). One definition so summariseStream's dd-ex token
    // and audio_clean's dedup tie-break can never disagree about what counts as EX.
    const isDdEx = (s) => /surround ex/i.test(mediaInfoFor(s)?.Format_Settings_Mode || '');
    // -=-=-= logTok  [all five] =-=-=-
    // The one sanitiser for any untrusted string an infoLog line echoes - a container title, handler, language token or free-text input. Control characters
    // become a space because infoLog is NEWLINE-DELIMITED: a raw newline in a container tag splits the line into a continuation carrying no ☐/☑/☒ symbol,
    // which is a status line the plugin never wrote. The length cap exists because nothing bounds a container tag and Tdarr persists the whole infoLog.
    // Quotes and backslashes are deliberately KEPT - this is display-only and never feeds ffmpeg, so unlike escMeta the value should read faithfully.
    // Shared, and used by every echo site, because the rule is log-integrity relevant: a per-site spelling would let a hardening (also stripping
    // U+2028/U+2029, say, which JSON-embedded logs treat as line terminators) land at one echo site while the others keep emitting the character.
    const logTok = (v, max = 64) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max);
    // -=-=-= logSafe  [all five] =-=-=-
    // logTok with the truncation made VISIBLE: the same sanitising (see above), but a value that was actually cut ends in an ellipsis, so a reader can tell a
    // clipped echo from a value that genuinely ends there. EVERY echo of an unbounded value goes through this - a free-text input, a container tag, a sidecar
    // path - so the marker means one thing in every plugin rather than appearing in whichever one happened to wrap it. summariseStream's tokens deliberately
    // do NOT: they call logTok directly at its 64 cap, where an ellipsis would render inside an [attach:...] token for any ordinary long mimetype or filename.
    const logSafe = (value, max = 200) => { const s = logTok(value, Infinity); return s.length > max ? `${s.slice(0, max)}…` : s; };
    // -=-=-= summariseStream [all five] =-=-=-
    // The [type:details] summary token. Audio & subtitle append /default then EVERY role marker that applies. /default reads the REAL disposition flag
    // alone - a title keyword must not flip a selection flag; every other marker uses the same flag-OR-title-keyword test the sort keys use, so every
    // plugin's summary lines up. Exception: the subtitle /original is a raw flag, display only - no classifier scopes it to subtitles. subrip shows as
    // srt. Audio uses codecDisplayName so a DTS subtype or object-audio layer the container codec_name hides shows in the token. The optional second
    // argument describes a RE-ENCODED output track as { codec, channels, bps, rate } - so NEVER pass this helper straight to .map(): Array.map would
    // supply the element index as that argument.
    const summariseStream = (s, out) => {
        // Every container-supplied value here (language tags, attachment filenames, mimetypes) is clamped via logTok - see its header for why; 64 covers the
        // longest registered mimetype subtype (59), everything else is far shorter.
        const tok = logTok;   // the shared sanitiser at its default 64-char cap
        // A mimetype's log token: its subtype with any experimental x- prefix stripped (application/x-truetype-font -> truetype-font). The attachment and
        // data label fallbacks below implement the same rule, so it lives once here.
        const mimeSubtype = (m) => (m.includes('/') ? m.slice(m.indexOf('/') + 1).replace(/^x-/, '') : '');
        const type = codecTypeOf(s);
        let codec = codecNameOf(s) || 'unknown';
        if (codec === 'subrip') codec = 'srt';
        const langRaw = tok(resolveLang(s) || 'und');
        const lang = langRaw !== 'und' ? langRaw : '';
        const def = s.disposition?.default === 1 ? '/default' : '';
        if (type === 'video') {
            const vmi = mediaInfoFor(s);
            const vHeight = Number(s.height || vmi?.Height || 0);
            const vTenbit = is10Bit(s, vmi);
            const vHdr = isHdrVideo(s, vmi);
            // HDR sub-type marker, shown in place of 'hdr'. DV via the shared isDolbyVisionVideo - also surfacing Profile-5 DV whose non-standard transfer
            // sets no hdr flag. HDR10+ and HDR Vivid are stream-visible only via mediaInfo (ffprobe carries their metadata per-FRAME, which Tdarr doesn't
            // probe), so both degrade to plain 'hdr' without it. A stream can carry BOTH at once (real DVB multiplexes do), so the token names every
            // format present - 'hdr10+/vivid'.
            const vHdrFmt = String(vmi?.HDR_Format || vmi?.HDR_Format_Compatibility || '').toLowerCase();
            const vDv = isDolbyVisionVideo(s, vmi);
            const vDynTok = [HDR10P_RE.test(vHdrFmt) ? 'hdr10+' : '', VIVID_HDR_RE.test(vHdrFmt) ? 'vivid' : ''].filter(Boolean).join('/');
            const vHdrTok = vDv ? 'dv' : (vDynTok || (vHdr ? 'hdr' : ''));
            const vParts = [codec, vHeight > 0 ? `${vHeight}p` : '', vTenbit ? '10bit' : '', vHdrTok].filter(Boolean).join(' ');
            return `[video:${vParts}${isCoverArt(s) ? '/cover' : ''}]`;
        }
        if (type === 'audio') {
            // What survives a RE-ENCODE is decided here, once: language and disposition markers carry through and still read off the source stream; the
            // source-only mediaInfo markers (EX matrix, commercial subtype) do NOT - a fresh encode has neither, so claiming them would be false.
            const chNum = out ? out.channels : s.channels;
            const ch = chNum ? `${chNum}ch` : '';
            // An explicit pre-formatted rate string wins - a VBR encode's rate is an ESTIMATE ('~192k') that cannot be known until the encode runs.
            const bps = Number((out ? out.bps : s.bit_rate) || 0);
            const rate = (out && out.rate) || (bps > 0 ? `${Math.round(bps / 1000)}k` : '');
            const role = `${isCommentary(s) ? '/commentary' : ''}${isDescriptive(s) ? '/description' : ''}`;
            const prov = `${hasDisposition(s, 'dub') ? '/dub' : ''}${hasDisposition(s, 'original') ? '/original' : ''}`;
            const surEx = !out && isDdEx(s) ? 'dd-ex' : '';
            // A re-encode is named by the codec it is being encoded TO - resolved through a bare object so no source profile/long-name/mediaInfo can leak in.
            const name = out ? codecDisplayName({ codec_name: out.codec }) : codecDisplayName(s);
            return `[audio:${[lang, ch, surEx, name, rate].filter(Boolean).join(' ')}${def}${role}${prov}]`;
        }
        if (type === 'subtitle') {
            // A subtitle can also carry 'visual_impaired' and 'original' (mkvtoolnix writes either; the sidecar round trip restores them) but
            // dispositionTypes scopes both to audio - so 'original' is read as a RAW flag here, exactly like /default and /forced: a title keyword must
            // not be able to invent one. visual_impaired needs no special case - isDescriptive reads that raw flag itself.
            const descriptive = isDescriptive(s);
            const role = `${isCommentary(s) ? '/commentary' : ''}${descriptive ? '/description' : ''}${isSdh(s) ? '/sdh' : ''}${isLyrics(s) ? '/lyrics' : ''}`;
            const forced = hasDisposition(s, 'forced') ? '/forced' : '';
            return `[sub:${[lang, codec].filter(Boolean).join(' ')}${def}${forced}${role}${s.disposition?.original === 1 ? '/original' : ''}]`;
        }
        if (type === 'attachment') {
            // codec_name is often absent/'none' on attachments (fonts especially): fall back to the filename extension, then the mimetype - fonts read
            // 'font', everything else the mimetype SUBTYPE (image/png -> png) - so a removed attachment is legible by what it actually is.
            let label = codec;
            if (label === 'unknown' || label === 'none') {
                const { mime, ext } = attachmentNameParts(s);
                const sub = mimeSubtype(mime);
                if (FONT_EXTS.includes(ext)) label = ext;
                else if (isFontMime(mime)) label = 'font';
                else if (ext) label = ext;
                else if (sub) label = sub;
            }
            return `[attach:${tok(label)}]`;
        }
        if (type === 'data') {
            // As for attachments: when codec_name is absent/generic, surface the mimetype SUBTYPE so a removed data stream is legible.
            const dmime = (s.tags?.mimetype || '').trim().toLowerCase();
            const dsub = mimeSubtype(dmime);
            return `[data:${tok((codec === 'unknown' || codec === 'none') && dsub ? dsub : codec)}]`;
        }
        return `[${type || 'unknown'}:${codec}]`;
    };
    // -=-=-= summariseAll [all five] =-=-=-
    // A whole stream list as its token line - the Input streams line, and every plain "Expected results" line. Those are meant to be the SAME view of the
    // stream set before and after, often from mutually exclusive branches, so hand-typed copies drift in a way only one run type ever shows.
    const summariseAll = (list) => list.map((s) => summariseStream(enrichStream(s))).join('');

    // -=-=-= globalOutputOpt [all five] =-=-=-
    // Output-side options applied to EVERY run (the place for any universal muxer/output flag). -max_muxing_queue_size 9999 pre-empts ffmpeg's "Too many
    // packets buffered" interleave error (mostly vestigial on ffmpeg 7.x, cheap insurance); -flush_packets 0 buffers muxer writes instead of flushing per
    // packet - throughput-optimal for file muxing, so always applied rather than exposed as a toggle.
    const globalOutputOpt = ' -max_muxing_queue_size 9999 -flush_packets 0';

    // -=-=-= streamTag [all five] =-=-=-
    // infoLog stream tag: the SOURCE ffprobe index as a fixed 5-char field so columns line up (widens past [s99]). Omitted where a line concerns no single
    // source stream - whole-file summaries, and brand-new/appended streams that have no source index of their own.
    const streamTag = (index) => `[s${String(index).padStart(2, ' ')}]`;

    // -=-=-= creationTimeArg [all five] =-=-=-
    // The -metadata restating the file's creation date on a write ('' when it has none): an mp4 or mov's mvhd date or a Matroska DateUTC, a camera's
    // recording date. fftools drops creation_time from the global tags it copies, so every write lost it. -map_metadata 0 keeps it too, but brings back an
    // MXF's COMPANY_NAME, PRODUCT_NAME and PRODUCT_VERSION, which fftools leaves out on purpose; restated, the date is all that changes - an mp4 dates each
    // track from it too, and mediaInfo's Encoded_Date returns (ffprobe and mediainfo.js read-back of mp4, mkv and MXF writes, jellyfin-ffmpeg 8.1.2,
    // 2026-12-06). A date a muxer cannot parse is skipped with a warning and the write goes on. Under use_metadata_tags (mp4TagPlan) an mp4 also takes
    // the date as one QuickTime key beside every other global tag (72 header bytes; mediainfo.js lists it among them), which ffprobe reads back as the same
    // single creation_time, and a second write reads back the same; left out there, the write loses the date outright (a camera mp4, 8.1.2, 2026-12-06).
    const creationTimeArg = () => {
        const t = String(getTagCI(file?.ffProbeData?.format?.tags, 'creation_time') || '').trim();
        return t ? ` -metadata "creation_time=${escMeta(t)}"` : '';
    };
    // -=-=-= languageRegionLost (+ regionLossLines) [all five] =-=-=-
    // The region or script subtag a track's language loses on a write, '' when none: MKVToolNix stores a regional track as the plain ISO 639-2 code (spa,
    // chi) plus a LanguageBCP47 element (es-419, zh-Hant), ffprobe reads only the code and mediaInfo the BCP-47 form, and ffmpeg writes the tag it is given and
    // never that element - so the region survives only where the written tag carries it (mkvmerge 104 files through every plugin's write, jellyfin-ffmpeg
    // 8.1.2, 2026-12-05). `s` is the stream as the write tags it. clean_and_remux's method_tag_language=bcp47 writes the region into the tag of an mkv, which
    // every later write then copies.
    const languageRegionLost = (s) => {
        const tag = String(s?.tags?.language || '').trim();
        const mi = String(mediaInfoText(mediaInfoFor(s)?.Language) || '').trim();
        if (!tag || /[-_.]/.test(tag) || !/^[A-Za-z]{2,3}-/.test(mi)) return '';
        try {
            const [base] = Intl.getCanonicalLocales(tag);
            const [full] = Intl.getCanonicalLocales(mi);
            return base !== 'und' && full.startsWith(`${base}-`) ? full : '';
        } catch (e) { return ''; }
    };
    // One line per stream in `streams` (each as the write tags it) whose region the write loses: `tag` names the setting behind it, and `fix` what keeps
    // it - by default clean_and_remux's restatement, on a Matroska write.
    const regionLossLines = (container, streams, tag = '', fix = isMatroskaFamily(container)
        ? '; clean_and_remux run first with method_tag_language=bcp47 keeps it' : '') => (streams || []).map((s) => {
        const region = languageRegionLost(s);
        const why = isMp4Family(container) ? `.${String(container).toLowerCase()} stores only a 3-letter code` : 'ffmpeg writes only the language code';
        return !region ? '' : `☒${streamTag(s.index)}${tag} The ${codecTypeOf(s)} language's region (${logSafe(region, 32)}) is lost - ${why}, so it reads`
            + ` back as ${logSafe(String(s.tags.language).trim(), 16)}${fix}\n`;
    }).join('');
    // -=-=-= chapterLossLine [all five] =-=-=-
    // What a write loses of a Matroska file's chapters, '' when nothing: ffmpeg reads Matroska chapters as one flat list and writes them back as one edition,
    // one name per chapter, every chapter language und. Its demuxer reads the editions in turn and keeps a chapter only while the latest start it kept is
    // still 0:00 or the chapter starts after it, so a later edition loses each chapter starting no later than one before it - usually every one up to the
    // first edition's last start - and an ordered edition one listed after a later-starting one, with its play order. A chapter named in several languages
    // keeps only its last name, and a nested chapter is dropped and a hidden one shown (mkvmerge 104 files through every plugin's write, jellyfin-ffmpeg
    // 8.1.2, 2026-12-05 and -06). Tdarr's scan runs ffprobe without -show_chapters, so the reading is mediaInfo's: a Menu track per edition, its chapters
    // keyed by start time in edition order, each name led by its language ('en:Opening - fr:Ouverture'), an und one by none. mediaInfo lists a nested or
    // hidden chapter like any other, so neither is said, and a nested chapter can skew the count either way: the demuxer drops it while the count keeps it,
    // and one starting past its edition's last top-level chapter raises the start a later edition is tested against (nested at 3 s under a chapter at 1 s,
    // then a second edition from 0:00 at 1.5, 2 and 2.5 s: the line says 4, ffprobe 8.1.2 loses 2). No probe Tdarr runs gives a chapter's nesting.
    const chapterLossLine = () => {
        if (!isMatroskaFamily(file?.container)) return '';
        const LANG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*:/;
        const ZERO = '_00_00_00_000';
        const editions = (file?.mediaInfo?.track || []).filter((t) => t['@type'] === 'Menu')
            .map((t) => Object.entries(t.extra || {}).filter(([k]) => /^_\d\d_\d\d_\d\d_\d{3}$/.test(k)).map(([k, v]) => [k, String(v)]))
            .filter((e) => e.length);
        // Each name's per-language parts, read only from an edition whose every name leads with a language, as mediaInfo writes them: a title that merely
        // looks like one ('act: one') is no language.
        const parts = editions.map((e) => (e.every(([, v]) => LANG.test(v)) ? e.map(([, v]) => v.split(' - ').filter((p) => LANG.test(p))) : []));
        const langs = [...new Set(parts.flat(2).map((p) => p.slice(0, p.indexOf(':'))))];
        // The demuxer's test (above) over every edition's chapters in turn: how many it drops.
        let latest = ZERO;
        let dropped = 0;
        for (const [k] of editions.flat()) {
            if (latest === ZERO || k > latest) latest = k;
            else dropped += 1;
        }
        const lost = [editions.length > 1 ? `the ${editions.length} editions merge into one list` : '',
            dropped ? `${dropped} chapter${dropped > 1 ? 's' : ''} starting no later than an earlier-listed one ${dropped > 1 ? 'are' : 'is'} dropped` : '',
            parts.some((e) => e.some((p) => p.length > 1)) ? 'a chapter named in several languages keeps only its last name' : '',
            langs.length ? `the chapter language (${logSafe(langs.join(', '), 64)}) becomes und` : ''].filter(Boolean);
        return lost.length ? `☒Chapters: ${lost.join('; ')} - ffmpeg writes one flat chapter list\n` : '';
    };
    // -=-=-= MKV_TAG_LEVELS (+ tagLevelLossLine) [all five] =-=-=-
    // The Matroska TargetType names. ffprobe reads a global tag set at a named level as '<LEVEL>/<NAME>' (EPISODE/TITLE), and ffmpeg writes it back as an
    // untargeted tag of that literal name, so nothing reads it as the episode's title any more and mediaInfo's Title goes (mkvmerge 104 files through every
    // plugin's write, jellyfin-ffmpeg 8.1.2, 2026-12-05). A tag already written that way reads the same from ffprobe, but mediaInfo lists it as an extra
    // named <LEVEL>_<NAME>, so only a real level is said. ENCODER, the muxer's name, which ffmpeg rewrites anyway, is left out. Levels set by number alone
    // collide in the demuxer before any write, so no probe shows them.
    const MKV_TAG_LEVELS = ['COLLECTION', 'EDITION', 'ISSUE', 'VOLUME', 'OPUS', 'SEASON', 'SEQUENCE', 'ALBUM', 'OPERA', 'CONCERT', 'MOVIE', 'EPISODE',
        'PART', 'SESSION', 'TRACK', 'SONG', 'CHAPTER', 'SUBTRACK', 'MOVEMENT', 'SCENE', 'SHOT'];
    // The line for a write of a Matroska file into Matroska that flattens them, '' when it flattens none (an mp4 write's tag plan says what it drops).
    const tagLevelLossLine = (container) => {
        if (!isMatroskaFamily(file?.container) || !isMatroskaFamily(container)) return '';
        const extra = ((file?.mediaInfo?.track || []).find((t) => t['@type'] === 'General') || {}).extra || {};
        const keys = Object.keys(file?.ffProbeData?.format?.tags || {}).filter((k) => {
            const m = /^([A-Z]+)\/(.+)$/.exec(k);
            return !!m && MKV_TAG_LEVELS.includes(m[1]) && m[2].toUpperCase() !== 'ENCODER' && !Object.prototype.hasOwnProperty.call(extra, `${m[1]}_${m[2]}`);
        });
        return keys.length ? `☒Matroska tag levels are lost - ${logSafe(keys.join(', '), 200)} become untargeted tags of those names (ffmpeg writes no`
            + ' tag level)\n' : '';
    };
    // -=-=-= TS_FAMILY_EXTS (+ tsServices, tsServiceArgs, tsServiceLossLine) [all five] =-=-=-
    // An MPEG-TS programme's broadcast service name and provider (its SDT), which mediaInfo reads into a Menu track - Tdarr's scan runs ffprobe without
    // -show_programs. ffmpeg's TS muxer writes every stream into one service it names Service01, from FFmpeg, unless the output carries service_name and
    // service_provider tags, and Matroska and mp4 hold no programme at all (jellyfin-ffmpeg 8.1.2, 2026-12-05). So a write into the MPEG-TS family restates
    // the name of a file with one named service, and any other write of a named one says what is lost. ffmpeg's own Service01 / FFmpeg is no name to keep.
    const TS_FAMILY_EXTS = ['ts', 'm2ts', 'mts', 'm2t', 'tp', 'trp', 'tod'];
    const tsServices = () => (file?.mediaInfo?.track || []).filter((t) => t['@type'] === 'Menu' && String(t.ServiceName || '').trim()
        && !(/^Service\d+$/.test(String(t.ServiceName).trim()) && String(t.ServiceProvider || '').trim() === 'FFmpeg'))
        .map((t) => ({ name: String(t.ServiceName).trim(), provider: String(t.ServiceProvider || '').trim() }));
    // The -metadata a write into `container` restates the one service with, '' when there is nothing to restate.
    const tsServiceArgs = (container) => {
        const sv = TS_FAMILY_EXTS.includes(String(container || '').toLowerCase()) ? tsServices() : [];
        return sv.length !== 1 ? '' : ` -metadata "service_name=${escMeta(sv[0].name)}"${sv[0].provider
            ? ` -metadata "service_provider=${escMeta(sv[0].provider)}"` : ''}`;
    };
    // The line for a write into `container` that loses the service names, '' when it keeps them or the file names none.
    const tsServiceLossLine = (container) => {
        const sv = tsServices();
        const tsOut = TS_FAMILY_EXTS.includes(String(container || '').toLowerCase());
        if (!sv.length || (tsOut && sv.length === 1)) return '';
        const named = sv.map((v) => `"${logSafe(v.name, 64)}"${v.provider ? ` (${logSafe(v.provider, 64)})` : ''}`).join(', ');
        return tsOut ? `☒The ${sv.length} broadcast services ${named} become one, which ffmpeg names Service01\n`
            : `☒The broadcast service name ${named} is lost - .${String(container).toLowerCase()} holds no programme\n`;
    };
    // ===== END SHARED: stream / language / preset helpers =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: unnamed subtitle codec =====
    // -=-=-= UNNAMED_CODECS / unnamedSub  [all five] =-=-=-
    // A subtitle stream ffmpeg cannot name, which ffprobe's JSON gives no codec_name ('' here; other writers print 'unknown' or 'none'): a Matroska CodecID
    // this build maps to no codec - mkvmerge's WebVTT (S_TEXT/WEBVTT, common in web-sourced files, which neither jellyfin-ffmpeg 8.1.2 nor mainline 9.0.2
    // reads) above all, and S_TEXT/USF, S_KATE and S_IMAGE/BMP measured - an AVI txts stream ffmpeg cannot identify, or a NUT subtitle whose tag it does not
    // know. mp4 and mov give an unknown subtitle sample entry no subtitle type at all (it probes as data).
    const UNNAMED_CODECS = ['', 'unknown', 'none'];
    const unnamedSub = (s) => codecTypeOf(s) === 'subtitle' && UNNAMED_CODECS.includes(codecNameOf(s));
    // -=-=-= unnamedSubsRefused  [all five] =-=-=-
    // The unnamed subtitles in `streams` a copy into `container` fails on (measured on jellyfin-ffmpeg 8.1.2, all six kinds above into every muxer the
    // plugins write). Only the nut muxer keeps one: it writes the stream's own tag back, so a NUT subtitle with a tag ffmpeg does not know copies NUT -> NUT
    // and reads back the same, while one with no tag - every Matroska and AVI one - is refused ("No codec tag defined", exit 234). matroska refuses every
    // one ("Subtitle codec none (0) is not supported", exit 178 on macOS, 218 on Linux), as do mp4 ("Could not find tag for codec none", 234), avi ("Subtitle
    // streams other than DivX XSUB", 176) and webm (234); mov and asf take a tagged one and a .ts or MPEG-PS file any, but each reads it back as data, a video
    // or a DVD subtitle, so no such file holds one to write back. A refusal takes the whole run down, sidecar outputs included, so every write of the file
    // fails in ffmpeg on every requeue: each plugin stops a pass that would copy one its output refuses, naming it, and leaves a file it has nothing to write
    // alone. clean_and_remux writes only matroska and mp4, so its mux gate counts every unnamed subtitle refused.
    const unnamedSubsRefused = (container, streams) => streams.filter((s) => unnamedSub(s) && !(container === 'nut' && Number(s.codec_tag) > 0));
    // -=-=-= codecIdNote  [all five] =-=-=-
    // mediaInfo still reads the CodecID ffmpeg cannot map, which tells the user which format such a subtitle is: ' (S_TEXT/USF)', or '' unread. A fourcc's
    // pad is trimmed ('DST ' reads ' (DST)').
    const codecIdNote = (s) => { const id = String(mediaInfoFor(s)?.CodecID ?? '').trim(); return id ? ` (${logSafe(id)})` : ''; };
    // -=-=-= WEBM_HOLDS  [all five] =-=-=-
    // The codecs a .webm holds - its muxer refuses any other, and any data stream (exit 234), and drops an attachment - so ffmpeg's routes out of a
    // Matroska file named .webm that holds anything else write a .mkv: written as a .webm, both routes failed (measured on jellyfin-ffmpeg 8.1.2).
    const WEBM_HOLDS = { video: ['vp8', 'vp9', 'av1'], audio: ['vorbis', 'opus'], subtitle: ['webvtt'], data: [] };
    // -=-=-= VTT_ROLE_FLAGS  [all five] =-=-=-
    // The role flags a converted track takes back, by the disposition ffprobe reads on it: mkvmerge's option for each, and ffmpeg's disposition into a .mkv
    // and into a .webm. Without them mkvmerge wrote every srt default and none of its roles, so a forced-only track came back as a default full one and an
    // SDH track as plain; given, mkvmerge's and ffmpeg's into a .mkv each read back as the source track's (measured on jellyfin-ffmpeg 8.1.2 and mkvtoolnix
    // 103). A .webm stores a subtitle's role only as its WebVTT kind and default and forced as flags: an SDH track goes in as the captions kind and reads
    // back as captions, which the plugins read as SDH, not as hearing_impaired; an original or commentary role ('') is not stored. A visual-impaired or
    // described one has no .webm form (null): the descriptions kind is a track mkvmerge and MediaInfo do not list, which a later mkvmerge mux leaves out,
    // and it reads back as descriptions, not visual_impaired - so a .webm route converting one writes a .mkv (unnamedSubStop).
    const VTT_ROLE_FLAGS = [['forced', 'forced-display', 'forced', 'forced'], ['hearing_impaired', 'hearing-impaired', 'hearing_impaired', 'captions'],
        ['captions', 'hearing-impaired', 'hearing_impaired', 'captions'], ['visual_impaired', 'visual-impaired', 'visual_impaired', null],
        ['descriptions', 'text-descriptions', 'descriptions', null], ['original', 'original', 'original', ''], ['comment', 'commentary', 'comment', '']];
    // -=-=-= unnamedSubStop  [all five] =-=-=-
    // The line a pass that would copy the unnamed subtitles `subs` out of a `container` file stops on, after its ☒: one is named in the [s N] field, several in
    // the text, each with the CodecID mediaInfo reads for it. setting is clean_and_remux's [input=value] tag, and remove words a plugin's own way to delete the
    // track. Only a Matroska WebVTT track (CodecID S_TEXT/WEBVTT) has a way to keep it, so only that CodecID is offered one (measured on jellyfin-ffmpeg 8.1.2
    // and mkvtoolnix 103): mkvextract takes it out as a .vtt, ffmpeg makes that an srt and mkvmerge muxes the srt back, where it reads as subrip and the copy
    // that failed runs. A .webm holds no srt, and mkvmerge writes no subtitle into WebM at all - it refuses WebVTT and srt alike, so it cannot even remove one
    // from a .webm that holds another subtitle - so a .webm's routes are ffmpeg's: the .vtt muxed back after every subtitle the file keeps reads as webvtt, and
    // the removal copies the rest whole. Each route puts back what the track carried that a .vtt or srt does not: its language, its flags (VTT_ROLE_FLAGS) and,
    // in words, as no title goes into a command unescaped, its name. Nothing keeps any other kind (ffmpeg reads no USF or Kate subtitle, and mkvextract
    // extracts no S_IMAGE/BMP), one whose CodecID went unread, or a subtitle outside Matroska (mkvextract opens no AVI or NUT, mkvmerge opens no NUT and reads
    // an AVI without its txts stream, and no muxer but nut keeps one), so those are offered the removal alone, by default an ffmpeg copy that leaves them out
    // (measured on an AVI, a NUT and a .webm: the rest copies whole, and the file then writes).
    const unnamedSubStop = (subs, container, setting = '', remove = null) => {
        const one = subs.length === 1;
        const it = one ? 'it' : 'them';
        const lead = `${one ? streamTag(subs[0].index) : ''}${setting}`;
        const webm = container === 'webm';
        const others = (file?.ffProbeData?.streams || []).filter((s) => !subs.some((x) => x.index === s.index));
        const keptSubs = others.filter((s) => codecTypeOf(s) === 'subtitle');
        const unheld = webm ? others.filter((s) => !(WEBM_HOLDS[codecTypeOf(s)] || []).includes(codecNameOf(s))) : [];
        const vtt = isMatroskaFamily(container) ? subs.filter((s) => mediaInfoFor(s)?.CodecID === 'S_TEXT/WEBVTT') : [];
        // The .webm routes write a .mkv - the removal where the file holds a stream no .webm can, the keep route also where it converts a visual-impaired
        // or described track, which has no .webm form (VTT_ROLE_FLAGS' null) - and the .mkv takes the .webm's place in the library.
        const vtDesc = webm && vtt.some((s) => VTT_ROLE_FLAGS.some(([d, , , k]) => k === null && s.disposition?.[d] === 1));
        const into = unheld.length ? ' into a .mkv' : '';
        const keepInto = unheld.length || vtDesc ? ' into a .mkv' : '';
        const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
        const held = !unheld.length ? '' : `this .webm also holds ${list(unheld.map((s) => `s${s.index} (${codecTypeOf(s) === 'attachment' ? 'an attachment'
            : codecNameOf(s) || codecTypeOf(s)})`))}, which no .webm can, so ffmpeg writes a .mkv to replace the .webm in the library: `;
        const descWhy = vtDesc && !unheld.length ? ' to replace the .webm in the library, as a .webm keeps a visual-impaired or described subtitle only as a'
            + ' track mkvmerge and MediaInfo do not list' : '';
        // Into a .mkv, a kept subtitle whose SDH role is a .webm's captions kind alone is restated as hearing_impaired: Matroska stores no captions flag
        // (readBackDispositions), and copied as it was the track read back plain (measured on 8.1.2).
        const captFix = (to) => (!to ? '' : keptSubs.map((s, k) => (s.disposition?.captions === 1 && s.disposition?.hearing_impaired !== 1
            ? ` -disposition:s:${k} +hearing_impaired` : '')).join(''));
        const dropMaps = `-map 0${subs.map((s) => ` -map -0:${s.index}`).join('')}`;
        const removal = remove ? remove(it)
            : isMatroskaFamily(container) && !webm ? `remove ${it} with mkvmerge` : `remove ${it} with ffmpeg${into} (${dropMaps}${captFix(into)} -c copy)`;
        const left = subs.filter((s) => !vtt.includes(s)).map((s) => `s${s.index}`);
        const v = vtt.length === 1 ? 'it' : 'them';
        // Each converted track's language, from its own tag: neither a .vtt nor an srt holds one, and the track came back with none (measured on both routes).
        // Where mediaInfo reads a region on the same language - 'pt-BR' behind the legacy 'por' ffprobe reads of an mkvmerge track - the region is named, as
        // both routes then write it back (measured). A tag not shaped as a language code (2-3 letters, then subtags) or und gives none; a well-shaped code
        // mkvmerge does not register ('zzz', 'jp') stops mkvmerge with its own error, writing nothing, where ffmpeg writes it as given (measured).
        const langOf = (s) => {
            const shaped = (l) => /^[a-z]{2,3}(?:-[a-z\d]{2,8})*$/i.test(l) && l.toLowerCase() !== 'und';
            const base = (l) => { try { return Intl.getCanonicalLocales(l)[0].split('-')[0]; } catch (e) { return null; } };
            const own = String(getTagCI(s.tags, 'language') || '').trim();
            const mi = mediaInfoText(mediaInfoFor(s)?.Language).trim();
            const l = mi.includes('-') && shaped(mi) && shaped(own) && base(mi) !== null && base(mi) === base(own) ? mi : own;
            return shaped(l) ? logSafe(l) : '';
        };
        const langs = vtt.map(langOf);
        const roles = (s) => VTT_ROLE_FLAGS.filter(([d]) => s.disposition?.[d] === 1);
        const def = (s) => (s.disposition?.default === 1 ? 1 : 0);
        const titles = vtt.map((s) => String(getTagCI(s.tags, 'title') || '').trim());
        // Each name in typographic quotes, which no shell reads as quoting beside the options it follows ("Director's Commentary" in single quotes read as an
        // unterminated one).
        const namesOf = vtt.map((s, n) => titles[n] && `s${s.index} “${logSafe(titles[n])}”`).filter(Boolean);
        const named = vtt.length === 1 ? (titles[0] ? `, its name “${logSafe(titles[0])}”` : '')
            : (namesOf.length ? `, each named as it was (${namesOf.join(', ')})` : '');
        // ffmpeg's route: each .vtt takes its language and flags at the output subtitle it becomes, after every one the file keeps, so each .vtt's input is
        // named - given in another order, Portuguese text read French (measured).
        const at = (n) => keptSubs.length + n;
        const disp = (s) => [...new Set([...(def(s) ? ['default'] : []), ...roles(s).map((r) => r[keepInto ? 2 : 3]).filter(Boolean)])].join('+') || '0';
        const ffArgs = vtt.map((s, n) => ` -map ${n + 1}`).join('')
            + vtt.map((s, n) => `${langs[n] ? ` -metadata:s:s:${at(n)} language=${langs[n]}` : ''} -disposition:s:${at(n)} ${disp(s)}`).join('');
        const ORD = ['second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
        const order = vtt.length === 1 ? 'the .vtt the second input'
            : list(vtt.map((s, n) => `${n ? `s${s.index}'s` : `s${s.index}'s .vtt`} the ${ORD[n] || `${n + 2}th`}${n ? '' : ' input'}`));
        // mkvmerge's route: the file's other subtitles are kept by name, as its track IDs (ffprobe's indices: attachments come after every track in both,
        // measured) - left in, a WebVTT track stopped the next pass again, and every repeat added an srt (measured). Named, not excluded with '!', which an
        // interactive shell reads as history unless quoted.
        const keepSel = keptSubs.length ? `--subtitle-tracks ${keptSubs.map((s) => s.index).join(',')}` : '--no-subtitles';
        const mkvOpts = (s, n) => [langs[n] && `--language 0:${langs[n]}`, `--default-track-flag 0:${def(s)}`,
            ...new Set(roles(s).map((r) => `--${r[1]}-flag 0:1`))].filter(Boolean).join(' ');
        const route = webm ? ` and mux the .vtt${vtt.length > 1 ? ' files' : ''} back with ffmpeg${keepInto}${descWhy}`
            + ` (${dropMaps}${ffArgs}${captFix(keepInto)} -c copy, ${order}${named})`
            : `, convert ${v} to srt with ffmpeg and mux the result${vtt.length > 1 ? 's' : ''} back with mkvmerge (${keepSel} ahead of the file, which leaves`
                + ` ${it} out, then ${list(vtt.map((s, n) => `${mkvOpts(s, n)} ahead of ${vtt.length > 1 ? `s${s.index}'s srt` : 'the srt'}`))}${named})`;
        const keep = !vtt.length ? '' : `to keep ${left.length ? vtt.map((s) => `s${s.index}`).join(', ') : it}, extract ${v} with mkvextract${route}`
            + `${left.length ? `, leaving out ${left.join(', ')}` : ''}; or `;
        return `${lead}${lead ? ' ' : ''}ffmpeg names no codec for ${one ? `this subtitle${codecIdNote(subs[0])}`
            : `subtitles ${subs.map((s) => `s${s.index}${codecIdNote(s)}`).join(', ')}`} and cannot copy ${it}, so this file cannot be written back - `
            + `${held}${keep}${removal}; then requeue`;
    };
    // ===== END SHARED: unnamed subtitle codec =====


    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker]: free-text list split =====
    // -=-=-= splitList  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
    // Tokenise a free-text comma list exactly one way across the suite: split on commas, trim each token, drop the empties - so ' eng , , jpn ' and 'eng,jpn'
    // are the same list. Every list a USER types goes through it (the language lists, stream_ordering's order_codec), because one settings string has to scope
    // the same tracks at every stage: a split rule hardened in one file and not the others silently means something different per plugin, and the damage is
    // invisible - an unmatched list reads as a clean run that did none of the requested work. Case is NOT folded here; each caller decides, since some lists
    // match through langKey (which lowercases) and some against lowercase canon codec names. Values this suite itself wrote (the awk_* marker and tag lists)
    // are a different concept and keep their own parsers.
    const splitList = (v) => String(v || '').split(',').map(t => t.trim()).filter(Boolean);
    // ===== END SHARED: free-text list split =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker]: language token failure =====
    // -=-=-= failLangToken  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
    // The failFile message echoes the offending token capped at 200 chars, with control characters collapsed to a space: free text is unbounded and Tdarr
    // persists the whole error message, and a raw newline in the echo would split the line into a continuation carrying no ☐/☑/☒ status symbol.
    const failLangToken = (name, token) => failFile(`[${name}=${logSafe(token)}] not a recognised language`
        + ' - use an ISO-639 code (en/eng/fre), an English name (English), a BCP-47 tag (pt-BR), or a special code (und/mul/zxx/mis/qaa-qtz)');
    // -=-=-= checkLangLists  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
    // The free-text language lists' counterpart of checkDropdowns: one loop over [input name, raw tokens] rows, failing on the first token this plugin's
    // knownLangToken does not recognise. Rows and tokens run in order, so the first failure is the first bad token of the first listed input.
    const checkLangLists = (checks) => {
        for (const [name, tokens] of checks) for (const tok of tokens) if (!knownLangToken(langKey(tok))) failLangToken(name, tok);
    };
    // ===== END SHARED: language token failure =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: dolby vision detection =====
    // -=-=-= DV_FOURCC_RE [all five] =-=-=-
    // The DV fourccs: HEVC dvhe/dvh1, AVC dvav/dva1, AV1 dav1. Named so the set has ONE definition (video_clean's dvCodecTag tests the same constant).
    // Non-global, so `.test()` on one shared instance is stateless.
    const DV_FOURCC_RE = /^(dvhe|dvh1|dvav|dva1|dav1)$/;

    // -=-=-= dvDeclared (+ isIptC2Video, isDolbyVisionVideo) [all five] =-=-=-
    // The Dolby Vision the file declares for a stream, both probes: the fourcc, a mediaInfo HDR_Format naming Dolby Vision, or an ffprobe DOVI configuration
    // record / dolby-vision side_data. A write keeps or drops what is declared, so the box and fourcc logic reads this (mp4StrictArg's -strict unofficial,
    // movLosesDvBox). Pass the stream's paired mediaInfo (mediaInfoFor(stream)); a single-probe false negative would silently lose the boxes.
    const dvDeclared = (ffstream, mi) => DV_FOURCC_RE.test((ffstream?.codec_tag_string || '').toLowerCase().trim())
        || String(mi?.HDR_Format || mi?.HDR_Format_Compatibility || '').toLowerCase().includes('dolby vision')
        || (Array.isArray(ffstream?.side_data_list) ? ffstream.side_data_list : [])
            .some((sd) => /dovi configuration record|dolby vision/i.test(String(sd?.side_data_type || '')));
    // A video on IPT-C2, Dolby Vision's own colour matrix (the Profile 5 and 20 base): its picture is Dolby Vision whether or not the file declares it, as a
    // copy can drop the record while the frames keep the RPU (ffmpeg and mkvmerge write no Profile 20 record into Matroska). ffprobe alone names it:
    // mediainfo.js 0.2.0 gives no matrix_coefficients for it (MediaInfoLib 26.10 spells it IPT-PQ-C2; both read 2026-12-03).
    const isIptC2Video = (ffstream) => String(ffstream?.color_space || '').toLowerCase().trim() === 'ipt-c2';
    // Whether a stream is Dolby Vision: declared, or on the IPT-C2 matrix. Drives the summariseStream dv token, colourRestate and sub_worker's caption-strip
    // refusal. video_clean's guard_dv ENCODE routing uses its own dvSignal instead - libx265 -dolbyvision hard-requires a real RPU (see the note there).
    const isDolbyVisionVideo = (ffstream, mi) => dvDeclared(ffstream, mi) || isIptC2Video(ffstream);
    // ===== END SHARED: dolby vision detection =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: dolby vision record =====
    // -=-=-= doviRecord [all five] =-=-=-
    // The stream's Dolby Vision configuration record as ffprobe reports it, or undefined.
    const doviRecord = (s) => (Array.isArray(s?.side_data_list) ? s.side_data_list : [])
        .find((sd) => /dovi configuration record/i.test(String(sd?.side_data_type || '')));
    // -=-=-= STAMP_PRIMARIES / STAMP_TRANSFERS / STAMP_MATRICES [all five] =-=-=-
    // The spelling each HDR colour value is written in, keyed by both probes' lowercased spellings (ffprobe's enum name, MediaInfo's label): video_clean's
    // encode stamp (setparams) and a copy's restatement (colourRestate's -color_* options) take the same names. Only HDR values are listed, so neither ever
    // writes an SDR tag over the stream's own. ipt-c2, Dolby Vision's own matrix, is left out on purpose: a tonemap relabels it bt2020nc, without which both
    // GPU islands refuse the frame (their format negotiation has no ipt-c2 - a real Profile 20 clip exited 178 on videotoolbox and OpenCL, jellyfin-ffmpeg
    // 8.1.2) while tonemapx renders the same pixels either way. A guard_dv preserve needs no matrix stamp: libx265 writes ipt-c2 on every Profile 5 it encodes.
    const STAMP_PRIMARIES = { bt2020: 'bt2020', 'bt.2020': 'bt2020', smpte431: 'smpte431', 'dci p3': 'smpte431', smpte432: 'smpte432',
        'display p3': 'smpte432' };
    const STAMP_TRANSFERS = { smpte2084: 'smpte2084', pq: 'smpte2084', 'arib-std-b67': 'arib-std-b67', hlg: 'arib-std-b67' };
    const STAMP_MATRICES = { bt2020nc: 'bt2020nc', 'bt.2020 non-constant': 'bt2020nc', bt2020c: 'bt2020c', 'bt.2020 constant': 'bt2020c' };
    // -=-=-= colourRestate (+ colourAsCopied, colourRestateArgs, colourRestateLog) [all five] =-=-=-
    // The colour a -c copy of a Dolby Vision or HDR video restates: each field ffprobe lacks that mediaInfo names a known HDR value for (the STAMP_* tables),
    // with the ffmpeg option that writes it and the word a log line uses. jellyfin-ffmpeg 8.1.2 takes a container's colour over the bitstream's all-or-nothing,
    // so a Matroska Colour element naming only some of the three reads - and copies - the rest as unknown, while mediaInfo still reads them off the bitstream;
    // its muxers then drop a Dolby Vision record that needs them (dvRecordSurvivesCopy). The -color_* output options take effect on a copy: restated, a real
    // Profile 8.1 kept its record, and it and an HDR10 read back whole on both probes, in mkv and mp4 (jellyfin-ffmpeg 8.1.2, 2026-11-20). The restatement only
    // rides a remux something else starts, and the next pass reads the colour whole and restates nothing. `mi` is the stream's own mediaInfo track.
    const COLOUR_RESTATE = [['color_primaries', 'colour_primaries', STAMP_PRIMARIES, 'color_primaries', 'primaries'],
        ['color_transfer', 'transfer_characteristics', STAMP_TRANSFERS, 'color_trc', 'transfer'],
        ['color_space', 'matrix_coefficients', STAMP_MATRICES, 'colorspace', 'matrix']];
    const colourRestate = (s, mi = mediaInfoFor(s)) => (codecTypeOf(s) !== 'video' || isCoverArt(s) || !(isDolbyVisionVideo(s, mi) || isHdrVideo(s, mi))
        ? [] : COLOUR_RESTATE.filter(([field]) => !s[field]).map(([field, miField, table, flag, word]) => {
            const read = String(mi?.[miField] || '').toLowerCase().trim();
            return { field, flag, word, value: Object.prototype.hasOwnProperty.call(table, read) ? table[read] : '' };
        }).filter((r) => r.value));
    // Stream s with its colour as a copy writes it.
    const colourAsCopied = (s, mi = mediaInfoFor(s)) => ({ ...s, ...Object.fromEntries(colourRestate(s, mi).map((r) => [r.field, r.value])) });
    // The -color_* args on `kept`, the streams the output writes in output order: each video is addressed by its place among
    // the output's video streams. `miOf` reads a stream's mediaInfo track (video_clean's restore passes the original file's).
    const colourRestateArgs = (kept, miOf = mediaInfoFor) => kept.filter((s) => codecTypeOf(s) === 'video')
        .map((v, n) => colourRestate(v, miOf(v)).map((r) => ` -${r.flag}:v:${n} ${r.value}`).join('')).join('');
    // One ☐ line per video the args restate.
    const colourRestateLog = (kept, miOf = mediaInfoFor) => kept.map((s) => [s, colourRestate(s, miOf(s))]).filter(([, r]) => r.length)
        .map(([s, r]) => `☐${streamTag(s.index)} Restating the video's colour (${r.map((x) => `${x.word} ${x.value}`).join(', ')}) - its container`
            + ` names only part of it, and a copy would leave the rest unknown${doviRecord(s) ? ' and drop the Dolby Vision record' : ''}\n`).join('');
    // -=-=-= dvRecordSurvivesCopy [all five] =-=-=-
    // Whether a -c copy keeps the stream's Dolby Vision record (true with none), the fourcc aside: jellyfin's muxers check the base layer's pixel
    // format and colour against the compat id (its ff_isom_validate_dovi_config) and drop a record that fails under ANY fourcc, mkv to mkv included, so
    // any remux costs such a stream its Dolby Vision. Matched the copy on all 17 measured sources (P5, P7, P8.1, P8.2, P8.4, P20 from Dolby, ffmpeg,
    // mkvmerge, MP4Box and an iPhone-style mov). It reads the colour a copy writes (colourAsCopied), which every copy restates. Compat 0's fourcc
    // condition is dvNeedsDvFourcc's (below). Read by clean_and_remux's convert gate, hevcCopyPlan's Matroska arm and dvCopyDropsRecord (below).
    const dvRecordSurvivesCopy = (s) => {
        const c = colourAsCopied(s);
        const id = String(doviRecord(s)?.dv_bl_signal_compatibility_id ?? '');
        const p10 = s.pix_fmt === 'yuv420p10le';
        const hdr = (trc) => p10 && c.color_transfer === trc && c.color_primaries === 'bt2020' && c.color_space === 'bt2020nc' && c.color_range === 'tv';
        return id === '0' ? p10 : id === '1' || id === '6' ? hdr('smpte2084') : id === '2' ? s.pix_fmt === 'yuv420p' : id === '4' ? hdr('arib-std-b67') : true;
    };
    // -=-=-= dvNeedsDvFourcc [all five] =-=-=-
    // A record naming no compatible base (compatibility id 0: Profile 5). jellyfin's muxers write a compat-0 record's box only under a dvh1/dvhe fourcc or no
    // tag at all (its ff_isom_validate_dovi_config), so under hev1 or hvc1 the stream silently becomes plain HEVC whose IPT colour every player shows wrong.
    // Every other compat id is checked against the stream's colour instead, under any fourcc.
    const dvNeedsDvFourcc = (s) => String(doviRecord(s)?.dv_bl_signal_compatibility_id) === '0';
    // -=-=-= movLosesDvBox (+ dvLostReadBack, movDvReadBack) [all five] =-=-=-
    // Whether a write into `container` takes this video stream's Dolby Vision box away. The mov muxer (MODE_MOV) writes no dvcC/dvvC box under any fourcc
    // (0 of 110 readable .mov outputs, jellyfin 8.1.2), so -strict unofficial does not help: an iPhone Profile 8.4 .mov remuxed into .mov reads back as
    // plain HLG HEVC. `-f mp4` is no escape, as the mp4 muxer refuses that file's mebx tracks. clean_and_remux writes only mkv or mp4, so the box survives
    // when it runs first. A fourcc-only signal (a dvhe .mov whose box is gone) counts too, as the stream still reads as Dolby Vision; movDvLossLine says
    // it holds no box. A stream only its IPT-C2 matrix calls Dolby Vision has no box to lose (dvDeclared). Cover art is never the subject.
    // awk-ffmpeg-test's dvbox:p5-fourcc row measures it (its mov-annexb-hvc1 cell): that cell turning present means .mov can carry the box and this is stale.
    const movLosesDvBox = (container, s) => container === 'mov' && codecTypeOf(s) === 'video' && !isCoverArt(s) && dvDeclared(s, mediaInfoFor(s));
    // Stream s as the next pass reads it once a write has dropped its Dolby Vision record, for an Expected results token: the record gone and mediaInfo
    // detached (index -1, summariseStream joins by index), its transfer kept so the hdr token stands. Where mediaInfo's HDR_Format names a static layer
    // beside the Dolby Vision and the transfer names no HDR curve (none, or a loose bt2020-10), that layer is what the next pass reads ('Dolby Vision /
    // SMPTE ST 2086' reads back 'SMPTE ST 2086', hdr), so smpte2084 stands in for it; an HDR10+ layer there reads back hdr10+ but is predicted hdr.
    const dvLostReadBack = (s) => {
        const others = String(mediaInfoFor(s)?.HDR_Format || '').split('/').filter((p) => p.trim() !== '' && !/dolby vision/i.test(p));
        const trc = videoTransferOf(s);
        return { ...s, side_data_list: [], color_transfer: others.length && !HDR_TRANSFERS.includes(trc) ? 'smpte2084' : trc, index: -1 };
    };
    // The same once a .mov write has taken the box. An untagged copy writes a dvh1 stream as hev1 and keeps dvhe, which still reads dv (both measured on
    // jellyfin 8.1.2).
    const movDvReadBack = (container, s) => (movLosesDvBox(container, s) ? { ...dvLostReadBack(s),
        codec_tag_string: String(s.codec_tag_string || '').toLowerCase().trim() === 'dvh1' ? 'hev1' : s.codec_tag_string } : s);
    // -=-=-= dvCopyFourcc [all five] =-=-=-
    // The fourcc a -c copy through the mp4 muxer (mp4, and m4v, m4b, f4v and ismv under -f mp4) must give a video to keep its Profile 5 record, or '' where
    // its own serves or none can. The muxer carries the source fourcc through a copy, and under hev1/hvc1 the record is lost (dvNeedsDvFourcc), so each
    // takes the Dolby Vision fourcc that reads its hvcC the same way: hev1 (parameter sets in-band) dvhe, hvc1 dvh1. Both kept the record and decoded on
    // jellyfin 8.1.2, a real Profile 5 copied each way, into each of those extensions. AV1 under av01 has none: dav1 keeps the record, but production
    // ffprobe then reads the stream as codec_name=unknown (awk-ffmpeg-test's dvbox:av1-p10-fourcc row re-measures it; its dav1 cell reading av1 means AV1
    // has a Dolby Vision fourcc too). Nothing in .mov (movLosesDvBox).
    const dvCopyFourcc = (container, s) => {
        if (!['mp4', 'm4v', 'm4b', 'f4v', 'ismv'].includes(container) || !dvNeedsDvFourcc(s)) return '';
        const tag = String(s.codec_tag_string || '').toLowerCase().trim();
        return tag === 'hev1' ? 'dvhe' : tag === 'hvc1' ? 'dvh1' : '';
    };
    // -=-=-= dvCopyDropsRecord (+ dvCopyReadBack, dvCopyLossLine) [all five] =-=-=-
    // Whether a -c copy into `container` loses the stream's Dolby Vision record: one no copy keeps (dvRecordSurvivesCopy), or in the mp4 family a compat-0
    // record under a fourcc that is neither Dolby Vision's nor one dvCopyFourcc gives it - AV1 under av01, or hev1/hvc1 in a .mov.
    const dvCopyDropsRecord = (container, s) => !dvRecordSurvivesCopy(s) || (isMp4Family(container) && dvNeedsDvFourcc(s) && !dvCopyFourcc(container, s)
        && !DV_FOURCC_RE.test(String(s.codec_tag_string || '').toLowerCase().trim()));
    // Stream s as the next pass reads it after a -c copy into `container`, for every Expected results line of a copy: without a record the copy loses, and
    // without the box a .mov write takes.
    const dvCopyReadBack = (container, s) => movDvReadBack(container, dvCopyDropsRecord(container, s) ? dvLostReadBack(s) : s);
    // One warning per video a -c copy into `container` takes the record from, worded as the write-back plugins' movDvLossLine, which says a .mov
    // write's own loss. A stream under a Dolby Vision fourcc keeps it through the copy and still reads as Dolby Vision (only a colour mismatch costs such
    // a stream its record), so its line says the record is dropped rather than the Dolby Vision lost.
    const dvCopyLossLine = (container, streams, act = 'remux') => streams.filter((s) => codecTypeOf(s) === 'video' && !isCoverArt(s)
        && dvCopyDropsRecord(container, s) && !movLosesDvBox(container, s))
        .map((s) => {
            const tag = String(s.codec_tag_string || '').toLowerCase().trim();
            if (DV_FOURCC_RE.test(tag)) {
                return `☒${streamTag(s.index)} The Dolby Vision record is dropped in this ${act} - it does not match the video's colour, so no ffmpeg copy`
                    + ` keeps it; the ${tag} fourcc stays, so the file still reads as Dolby Vision\n`;
            }
            return `☒${streamTag(s.index)} Dolby Vision is lost in this ${act} - ${dvRecordSurvivesCopy(s) ? 'no fourcc this copy can give the video keeps'
                + ' its record' : 'its record does not match the video\'s colour, so no ffmpeg copy keeps it'}\n`;
        }).join('');
    // ===== END SHARED: dolby vision record =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: matroska light level =====
    // -=-=-= mkvLostCll (+ mkvUnreadCll, mkvCllLossLine) [all five] =-=-=-
    // A content light level `cll` ([MaxCLL, MaxFALL] in cd/m2, 0 = absent) that no ffmpeg reader sees once Matroska alone holds it, and that a write
    // carrying `kept` ([MaxCLL, MaxFALL]) loses -> cll, else null. matroskadec exports the Colour MaxCLL/MaxFALL only when both are non-zero
    // (matroskadec.c:2325), so one with a zero or missing field - matroskaenc writes a 1000/0 so, its MaxFALL element 0 - reaches no decoder, ffprobe or
    // muxer, and every ffmpeg write drops it, a -c copy into mkv or mp4 included (jellyfin-ffmpeg 8.1.2). Lost unless `kept` holds each non-zero field; it
    // defaults to the stream's own copy, which a copy keeps in the bitstream, as the stream's mediaInfo track `mi` reads it: the main field where its source
    // names Stream ('Container / Stream' where an mp4's clli box holds the same value), else MaxCLL_Original/MaxFALL_Original.
    const mkvUnreadCll = (cll, mi, kept) => {
        const own = kept !== undefined ? kept : ['MaxCLL', 'MaxFALL']
            .map((k) => parseInt(/stream/i.test(String(mi?.[`${k}_Source`] || '')) ? mi[k] : mi?.[`${k}_Original`], 10) || 0);
        return cll.includes(0) && cll.some((v, i) => v > 0 && v !== own?.[i]) ? cll : null;
    };
    // Such a light level this Matroska file holds: mediaInfo reads the elements, its MaxCLL/MaxFALL showing the container's copy (source Container) wherever
    // there is one. `mi` is the stream's mediaInfo track (video_clean's restore passes the original's).
    const mkvLostCll = (s, kept, mi = mediaInfoFor(s)) => {
        const cll = ['MaxCLL', 'MaxFALL'].map((k) => (/container/i.test(String(mi?.[`${k}_Source`] || '')) ? parseInt(mi[k], 10) || 0 : 0));
        return isMatroskaFamily(String(file.container || '').trim()) ? mkvUnreadCll(cll, mi, kept) : null;
    };
    // One warning per video a write copies that loses such a light level, from `streams` as the output maps them, each read through `miOf`. A re-encode's
    // is video_clean's to say (hdrCopyPlan).
    const mkvCllLossLine = (streams, miOf = mediaInfoFor) => streams.filter((s) => codecTypeOf(s) === 'video' && !isCoverArt(s)).map((s) => {
        const cll = mkvLostCll(s, undefined, miOf(s));
        return cll ? `☒${streamTag(s.index)} The video's content light level MaxCLL/MaxFALL ${cll[0]}/${cll[1]} cd/m2 is lost - Matroska holds it in elements`
            + ' ffmpeg cannot read (it reads one only with both values), so no remux keeps it\n' : '';
    }).join('');
    // ===== END SHARED: matroska light level =====
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: mp4 strict compliance arg =====
    // -=-=-= sphericalMapping [all five] =-=-=-
    // A 360-degree video's projection as ffprobe reports it off a Matroska Projection or an mp4/mov sv3d or vexu box - { side_data_type: 'Spherical Mapping',
    // projection: 'equirectangular', yaw, pitch, roll } - or undefined. ffprobe alone reads it, and it is what the muxer writes back: mediainfo.js 0.2.0
    // names no projection on either container (jellyfin-ffmpeg 8.1.2; an mkvmerge and an mkvpropedit equirectangular file, and their mp4 copies).
    const sphericalMapping = (s) => (Array.isArray(s?.side_data_list) ? s.side_data_list : [])
        .find((sd) => /^spherical mapping$/i.test(String(sd?.side_data_type || '').trim()));
    // -=-=-= unwritableProjection [all five] =-=-=-
    // Whether a video's projection is one no write keeps: Apple's parametric immersive (ffprobe's name for a vexu 'prim'), which matroskaenc drops
    // ('Unknown projection type') and the mp4, m4v and .mov muxers drop too ('Unsupported projection 6'), from a copy and an encode alike, at any
    // -strict (jellyfin-ffmpeg 8.1.2, each write read back).
    const unwritableProjection = (s) => /^parametric immersive$/i.test(String(sphericalMapping(s)?.projection || '').trim());
    // -=-=-= stereoLayoutOf [all five] =-=-=-
    // A video's stereo 3D layout, both-probe: ffprobe's Stereo 3D side data (a Matroska StereoMode or an mp4 st3d box), else mediaInfo's MultiView_Layout;
    // '' for a 2D video, or an 'unspecified' one, which names no layout. An anaglyph reads '' too: it is one colour-coded picture players show as it is, so
    // an mp4 loses only the flag, not the picture (ffprobe gives a Matroska anaglyph no side data; mediaInfo reads 'Anaglyph (cyan/red)').
    const stereoLayoutOf = (s) => {
        const sd = (s.side_data_list || []).find((x) => /^stereo 3d$/i.test(String(x.side_data_type || '').trim()));
        const t = String(sd?.type || '').trim();
        const layout = t && !/^(2d|unspecified)$/i.test(t) ? t : mediaInfoText(mediaInfoFor(s)?.MultiView_Layout).trim();
        return /anaglyph/i.test(layout) ? '' : layout;
    };
    // -=-=-= hasStereoEyes [all five] =-=-=-
    // Whether a video carries Apple's spatial stereo signal: the vexu eyes box naming no layout, ffprobe's Stereo 3D of type 'unspecified', over an MV-HEVC
    // stream's two views. An mp4 or m4v copy writes it only under -strict unofficial (mp4StrictArg) and a .mov copy at any level, while Matroska keeps none,
    // nor the setup the second view decodes by: FATE's spatial multiview.mov, with its rectilinear projection and with that box taken out, read back no
    // Stereo 3D from a plain mp4 or mkv copy and kept it under the flag and in .mov (jellyfin-ffmpeg 8.1.2, 2026-12-10).
    const hasStereoEyes = (s) => (s.side_data_list || []).some((x) => /^stereo 3d$/i.test(String(x.side_data_type || '').trim())
        && /^unspecified$/i.test(String(x.type || '').trim()));
    // -=-=-= mp4StrictArg [all five] =-=-=-
    // The ' -strict <level>' an mp4-family write needs, or '' when it needs none. Four independent reasons share one flag, because `experimental` is a strict
    // SUPERSET of `unofficial` and does every job:
    //   experimental - a TrueHD stream copied INTO mp4, which the muxer otherwise refuses outright (rc 88); `unofficial` does NOT satisfy it. Matched on
    //                  the raw codec_name, not resolveCodecName, whose refined truehdatmos would not equal 'truehd'.
    //   unofficial   - a Dolby Vision video stream, so the mov muxer keeps its dvcC/dvvC boxes; a plain copy drops them, demoting DV to plain HEVC/AV1
    //                  (verified on real HEVC + AV1 DV samples). Only what the file declares (dvDeclared) has a box to keep. Cover art is excluded so a
    //                  leading cover-art stream cannot mask a real DV stream.
    //                  Or a video with a projection (sphericalMapping): mp4 and m4v (-f mp4) write one only under it - in an sv3d box, or Apple's vexu box
    //                  alone for a half equirectangular, fisheye or rectilinear one, which has no sv3d form - so any other write, a copy or an encode, from
    //                  mkv or mp4, loses it. .mov writes only the vexu box, at any level: an equirectangular projection without its pose, and no cubemap or
    //                  tiled one. Under the flag an mp4 also gets that vexu box for an equirectangular projection (and an st3d box for a stereo layout),
    //                  beside which 8.1.2 reads the pose (yaw/pitch/roll) as 0 and the layout as unspecified though both are on disk, so they survive one mp4
    //                  write and the next drops them (the muxer cannot leave vexu out). No write keeps a parametric immersive one (unwritableProjection).
    //                  Nothing else moves: a non-spherical mp4, m4v or mov copy came out byte-identical under it, and libx264, libx265, libsvtav1, aac, ac3,
    //                  eac3, libopus and aac_at packets identical (all measured on jellyfin-ffmpeg 8.1.2).
    //                  Or a video COPIED with Apple's spatial stereo signal (hasStereoEyes), which an mp4-family copy writes only under it. A copy alone:
    //                  a re-encode keeps the first of the two views only (video_clean's MV-HEVC line), and under the flag a libx265 encode wrote the eyes
    //                  box over that one picture too.
    //                  Or an mp3 below 16 kHz, which the mp4 muxer refuses without it ('not standard', exit 234 at 8, 11.025 and 12 kHz; .mov takes
    //                  one either way; measured on jellyfin 7.1.4).
    // Pass the RAW file.ffProbeData.streams as `streams`: the DV and spherical signals (codec_tag_string / side_data_list) live only there. `copied` is the
    // subset this run emits as -c copy (defaults to all) - a caller that drops or re-encodes tracks passes its own survivor list, so a TrueHD track on its
    // way out never pulls in a flag the output does not need, nor a re-encoded video its stereo signal. Never decide this by regex over the half-built
    // argument string: it carries container-supplied -metadata title values verbatim, so a track titled " -strict foo" reads as already-emitted and the
    // remux silently drops a DV file's boxes.
    const mp4StrictArg = (container, streams, copied) => {
        if (!isMp4Family(container)) return '';
        const list = Array.isArray(streams) ? streams : [];
        const kept = Array.isArray(copied) ? copied : list;
        if (kept.some((s) => codecTypeOf(s) === 'audio' && codecNameOf(s) === 'truehd')) return ' -strict experimental';
        const lowRateMp3 = kept.some((s) => codecTypeOf(s) === 'audio' && codecNameOf(s) === 'mp3' && (Number(s.sample_rate) || 16000) < 16000);
        return lowRateMp3 || list.some((s) => codecTypeOf(s) === 'video' && !isCoverArt(s) && (dvDeclared(s, mediaInfoFor(s)) || sphericalMapping(s)))
            || kept.some((s) => codecTypeOf(s) === 'video' && !isCoverArt(s) && hasStereoEyes(s)) ? ' -strict unofficial' : '';
    };
    // -=-=-= viewDirectionOf [all five] =-=-=-
    // A 360-degree video's view direction as its lines name it, 'view direction (yaw Y, pitch P, roll R)', or '' for the pose of 0/0/0 nearly every
    // 360-degree file has.
    const viewDirectionOf = (s) => {
        const m = sphericalMapping(s);
        const pose = ['yaw', 'pitch', 'roll'].map((k) => Number(m?.[k]) || 0);
        return pose.some(Boolean) ? `view direction (yaw ${pose[0]}, pitch ${pose[1]}, roll ${pose[2]})` : '';
    };
    // -=-=-= sphericalLossLine [all five] =-=-=-
    // One warning per video in `streams` (as a write maps them) whose projection, or its view direction - a yaw, pitch or roll - the write loses. Into the
    // mp4 family: an mp4 or m4v keeps an equirectangular one's pose on disk where ffmpeg reads it back as 0, beside the vexu box (mp4StrictArg), and a .mov
    // holds none, so this is the last write that can say so (jellyfin-ffmpeg 8.1.2, a copy and an encode alike). A cubemap or tiled one gets no vexu box,
    // so its sv3d keeps the pose through every mp4 or m4v write, while a .mov, which holds vexu alone, keeps no such projection at all, at any pose, and
    // players show the flat packed picture: that line names the projection, with the view direction where there is one. A pose of 0/0/0, nearly every
    // 360-degree file's, loses nothing else. At every write, Matroska too, a projection no write keeps (unwritableProjection), with its view direction
    // where there is one: no setting decides that loss, so its line carries no tag and no way to keep it. `act` names a write that is not a remux; `tag`
    // and `keep` are the input tag and the way to keep it of a plugin with a container input.
    const sphericalLossLine = (container, streams, { act = 'remux', tag = '', keep = 'Matroska keeps it' } = {}) => streams
        .filter((s) => codecTypeOf(s) === 'video' && !isCoverArt(s)).map((s) => {
            const dir = viewDirectionOf(s);
            const posed = dir ? `, with its ${dir},` : '';
            if (unwritableProjection(s)) {
                return `☒${streamTag(s.index)} The video's parametric immersive projection${posed} is lost in this ${act} - no container ffmpeg writes keeps`
                    + ' it, so players no longer treat it as immersive video\n';
            }
            if (!isMp4Family(container)) return '';
            const mov = String(container).toLowerCase() === 'mov';
            const packed = (String(sphericalMapping(s)?.projection || '').trim().toLowerCase().match(/^(cubemap|tiled equirectangular)$/) || [])[0];
            if (mov && packed) {
                return `☒${streamTag(s.index)}${tag} The 360-degree video's ${packed} projection${posed} is lost`
                    + ` in this ${act} - ffmpeg writes none into the .mov, so players show the flat packed picture; ${keep}\n`;
            }
            if (!dir || packed) return '';
            const why = mov ? 'ffmpeg writes none into the .mov' : `ffmpeg reads it back as 0 off the .${container} it writes`;
            return `☒${streamTag(s.index)}${tag} The 360-degree video's ${dir} is lost in this ${act} - ${why}, so players and the next write see`
                + ` none; ${keep}\n`;
        }).join('');
    // ===== END SHARED: mp4 strict compliance arg =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: ffmpeg metadata escaping =====
    // -=-=-= escMeta [all five] =-=-=-
    // Tdarr does NOT pass the preset through a shell - it splits the string into a quote-aware argv array for child_process.spawn, so shell metacharacters
    // ($ ` ; |) are inert. The only injection vector is breaking out of the quoted value to inject a new ffmpeg ARGUMENT, which needs a double quote or a
    // control character; Tdarr's tokenizer strips quotes with no reliable backslash-escape convention, so we substitute rather than strip (each line below
    // says how). <io> must also be neutralised: it is the preset's OWN input/output split marker, and a second one inside a value silently DELETES every
    // argument after it - trailing -metadata writes and muxer flags never reach ffmpeg, with no error from either Tdarr or ffmpeg.
    const escMeta = (value) => String(value || '')
        .replace(/[\x00-\x1f\x7f]/g, ' ')  // control characters (newlines, null bytes, etc.) → space
        .replace(/\\/g, '/')               // backslash → forward-slash (inert, readable)
        .replace(/"/g, "'")                // double-quote → single-quote (safe inside the quoted value)
        .replace(/<io>/gi, '(io)');        // preset split marker → inert text (a value may never carry a second marker)
    // ===== END SHARED: ffmpeg metadata escaping =====
    // #endregion

    // #region SHARED helpers (2 sections: ffmpeg path … ffprobe path)
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: ffmpeg path =====
    // -=-=-= ffmpegPathOf [all five] =-=-=-
    // The node's ffmpeg: Tdarr hands a classic plugin otherArguments.ffmpegPath, and the bare name - a PATH lookup - stands in when it supplied none. Every
    // ffmpeg spawn in the five plugins resolves the binary here, so a change to how it is found reaches all of them at once.
    const ffmpegPathOf = (otherArgs) => String(otherArgs?.ffmpegPath || 'ffmpeg');
    // ===== END SHARED: ffmpeg path =====

    // ===== SHARED [sub_worker, video_clean]: ffprobe path =====
    // -=-=-= deriveFfprobePath  [sub_worker, video_clean] =-=-=-
    // The node's ffprobe. Tdarr hands a plugin otherArguments.ffmpegPath and nothing else, and it is not always a path to a file named ffmpeg: Tdarr's Linux
    // Docker image hands the bare command 'tdarr-ffmpeg', a PATH link into the jellyfin-ffmpeg install, whose ffprobe sits beside the REAL binary - a name test
    // accepting only 'ffmpeg' leaves every Docker node without an ffprobe read (guard_captions never protects there). It is the ffmpeg name with 'ffmpeg' in
    // the FINAL component swapped for 'ffprobe' (ffmpeg -> ffprobe, tdarr-ffmpeg -> tdarr-ffprobe, ffmpeg.exe -> ffprobe.exe), looked for beside the path as
    // given (a bare command resolved through PATH first) and then beside the target it links to. Only the final component: the production path carries 'ffmpeg'
    // as a DIRECTORY too (.../assets/app/ffmpeg/darwin_arm64/ffmpeg). A name with no 'ffmpeg' in it, or a derived file that is not there, gives '' - never
    // ffmpeg itself, which run with ffprobe's arguments would misreport the failure as an unreadable file. Every caller reads '' as "unknown".
    const deriveFfprobePath = (ffmpegPath) => {
        const given = String(ffmpegPath || '').trim();
        if (!given) return '';
        const pathMod = require('path');
        const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } };
        const token = 'ffmpeg';   // the part of the final component swapped for 'ffprobe'
        const swap = (p) => {
            const cut = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
            const base = p.slice(cut + 1);
            const at = base.toLowerCase().lastIndexOf(token);
            return at < 0 ? '' : `${p.slice(0, cut + 1)}${base.slice(0, at)}ffprobe${base.slice(at + token.length)}`;
        };
        let resolved = given;
        if (!/[\\/]/.test(given)) {   // a bare command is a PATH lookup, so resolve it the way the OS would
            const exts = process.platform === 'win32' ? ['', ...String(process.env.PATHEXT || '.EXE').split(';').filter(Boolean)] : [''];
            const dirs = String(process.env.PATH || '').split(pathMod.delimiter).filter(Boolean);
            resolved = dirs.flatMap((d) => exts.map((x) => pathMod.join(d, given + x))).find(isFile) || '';
            if (!resolved) return '';
        }
        const candidates = [swap(resolved)];
        try { candidates.push(swap(fs.realpathSync(resolved))); } catch (e) { /* an unresolvable link leaves the first candidate only */ }
        return candidates.find((c) => c && isFile(c)) || '';
    };
    // ===== END SHARED: ffprobe path =====
    // #endregion

    // #region SHARED helpers (1 section: decodable text subtitle vocabulary)
    // ===== SHARED [clean_and_remux, sub_worker]: decodable text subtitle vocabulary =====
    // -=-=-= LEGACY_TEXT_SUBS / CC_STREAM_SUBS / CC_STREAM_ENCODER  [clean_and_remux, sub_worker] =-=-=-
    // The decodable-to-text subtitle formats no container we target can store: clean_and_remux CONVERTS them on a remux (a bare -c copy would fail it)
    // and sub_worker EXTRACTS them, the only way they leave the file on a standalone run. Shared so the two cannot drift - a codec only one side knew
    // would convert on remux yet be invisible to a standalone extract. Every one has a decoder on the production build. LEGACY_TEXT_SUBS: PC/fansub
    // text codecs with no Matroska CodecID and no native mp4 support - they become srt (mkv, sidecar) or mov_text (mp4). CC_STREAM_SUBS: eia_608 as a
    // real SUBTITLE STREAM - rare but real (a QuickTime 608 capture in the corpus), NOT the bitstream-embedded closed captions (sub_worker's
    // embedded_cc). It takes CC_STREAM_ENCODER rather than srt: cc_dec emits ASS internally and the srt encoder passes unknown override tags THROUGH -
    // measured, 17 `{\an7}`-style tokens on positioned content against 0 for `text`, plus a <font> wrapper - which Plex renders as literal on-screen
    // words. `text` lands as subrip in matroska, so the choice costs nothing but the overrides; mov_text strips them too, so mp4 needs no case.
    const LEGACY_TEXT_SUBS = ['microdvd', 'mpl2', 'jacosub', 'sami', 'realtext', 'subviewer', 'subviewer1', 'vplayer', 'pjs', 'stl'];
    const CC_STREAM_SUBS = ['eia_608'];
    const CC_STREAM_ENCODER = 'text';
    // ===== END SHARED: decodable text subtitle vocabulary =====
    // #endregion

    // STYLED subtitles render through fonts that exist only as container attachments, so extracting one to a loose text file destroys the styling
    // irrecoverably - it is exported as a Matroska BUNDLE instead, subtitle plus every font attachment. Matroska is the only container that can: mp4/mov
    // reject ass and carry no attachments, WebM allows only WebVTT, and a fonts-ONLY Matroska writes unreadable. .mks is Matroska's subtitle-only
    // extension (.mkv/.mka mux identically, but a server that scans dotfiles - Emby - would read those as a video/music track). Verified on
    // jellyfin-ffmpeg 8.1.2: language, title, disposition and the font bytes all survive the round trip. The fixed marker token before the extension is
    // what makes a bundle name unambiguous: clean_and_remux's remove_imagesubs=export writes dot-prefixed .mks IMAGE-subtitle sidecars in the same name
    // shape, and importing one of those as a bundle would silently re-add the image subtitle that pass had just removed. clean_and_remux writes the token
    // on its OWN styled bundles, so those DO come back through the import as bundles - the whole point of exporting them in that form.
    // #region SHARED helpers (1 section: styled bundle vocabulary)
    // ===== SHARED [clean_and_remux, sub_worker]: styled bundle vocabulary =====
    // -=-=-= STYLED_BUNDLE  [clean_and_remux, sub_worker] =-=-=-
    // The styled-subtitle .mks bundle vocabulary, one definition for the two-plugin round trip: ext (extension), mark (the fixed name token before the
    // extension), fmt (the ffmpeg muxer format). clean_and_remux EXPORTS the bundle - its mp4 styled export deletes the source stream on the promise the .mks
    // is a complete record - and sub_worker RECOGNISES and RE-IMPORTS it (parseSidecar returns null, a silent skip, on a mark/ext mismatch). Shared because a
    // one-sided drift would strand the only copy of a styled subtitle on disk, unimportable and undiagnosed, and the shared-block check cannot see it while the
    // two sides spell the vocabulary in different shapes.
    const STYLED_BUNDLE = { ext: 'mks', fmt: 'matroska', mark: 'styled' };
    // ===== END SHARED: styled bundle vocabulary =====
    // #endregion

    // #region SHARED helpers (1 section: styled subtitle test)
    // ===== SHARED [clean_and_remux, sub_worker]: styled subtitle test =====
    // -=-=-= STYLED_SUBS / isStyledSub  [clean_and_remux, sub_worker] =-=-=-
    // ASS/SSA are the subtitle formats whose CONTENT is markup: positioning, drawing commands and style overrides live inside the cue text itself. Every
    // other text format degrades gracefully when converted - srt and webvtt lose only colour and alignment - but flattening a styled subtitle renders its
    // overrides as literal on-screen words, so both plugins must recognise the pair before deciding what to do with a subtitle, and must recognise the
    // same pair. Bitmap subtitle formats are not styled text and are handled separately in both.
    const STYLED_SUBS = ['ass', 'ssa'];
    const isStyledSub = (codec) => STYLED_SUBS.includes(String(codec).toLowerCase());
    // ===== END SHARED: styled subtitle test =====
    // #endregion

    // #region SHARED helpers (6 sections: preset path safety … language display name)
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: preset path safety =====
    // -=-=-= pathIsPresetSafe [all five] =-=-=-
    // True when a real on-disk path can be embedded in a preset's quoted "${path}" token. Tdarr never shells out, but its worker tokenises each preset half
    // with a quote-aware parser before spawning ffmpeg, so a " anywhere in the path closes the wrapper mid-token and everything after it becomes fresh argv
    // entries (a raw control character breaks the token just as badly). The literal <io> is refused for a second reason: it is the preset's own input/output
    // split marker, and Tdarr reads only the first two parts, so a path carrying one silently DELETES every argument after it. The name parts WE generate are
    // sanitised at their source, but a library or work-directory path has to stay literal - it can only be checked, never rewritten - so a caller that fails
    // this test refuses that one output (a sidecar, a cover's staged copy for -attach, or video_clean's restore from the library original) with a ☒ line rather
    // than emit the token.
    const pathIsPresetSafe = (p) => !/["\x00-\x1f\x7f]/.test(String(p)) && !/<io>/i.test(String(p));
    // ===== END SHARED: preset path safety =====

    // ===== SHARED [clean_and_remux, sub_worker]: font attachment test =====
    // -=-=-= isFontAttachment  [clean_and_remux, sub_worker] =-=-=-
    // True when an attachment stream is an embedded font. Identified three ways because older builds report codec_name 'none'/'unknown' for a font:
    // the ttf/otf codec name, a font mimetype, or a font filename extension. Read by clean_and_remux's attachmentKind (orphaned-font removal) and
    // sub_worker's styled-subtitle .mks bundle (the fonts that must travel with an extracted ASS/SSA so its styling survives the round-trip).
    const isFontAttachment = (s, parts) => {
        const { mime, ext } = parts || attachmentNameParts(s);
        return ['ttf', 'otf'].includes(codecNameOf(s)) || isFontMime(mime) || FONT_EXTS.includes(ext);
    };
    // ===== END SHARED: font attachment test =====

    // ===== SHARED [clean_and_remux, sub_worker]: sidecar path derivation =====
    // -=-=-= libFilePath / libDir / videoBase / sidecarLangToken  [clean_and_remux, sub_worker] =-=-=-
    // Where a sidecar is written, plus the two metadata-derived name parts that get interpolated into the quoted "${path}" token of a preset. These two plugins
    // are the only ones that write files next to the library video, and both must sanitise identically, so the derivation lives here rather than being spelled
    // out twice - it is security-relevant, and a copy outside the shared markers is one awk-shared-block-check structurally cannot compare.
    // originalLibraryFile is the true on-disk file; file.file is the fallback so the plugin still works when a caller (or the test harness) omits it.
    // videoBase and sidecarLangToken are sanitised at their source: a crafted filename or container language tag must not inject a path separator or
    // ".." (escaping libDir) or a " that closes the quote and appends ffmpeg args, and must not carry the preset's own <io> split marker (Tdarr reads
    // only the first two parts, so a second marker deletes every argument after it). Nothing bounds a container language tag either, so the token is
    // capped as well: 32 clears every real ISO 639 / BCP-47 value by a wide margin, while an uncapped one runs past NAME_MAX, and ffmpeg answers an
    // unopenable output path by refusing EVERY output of the run - the whole remux - rather than just that sidecar. The library DIRECTORY is deliberately
    // NOT sanitised - a real path has to stay literal - so callers CHECK the joined path with pathIsPresetSafe and refuse that one sidecar when it fails.
    const libFilePath = otherArguments?.originalLibraryFile?.file || file.file || '';
    const libDir = path.dirname(libFilePath);
    const videoBase = path.basename(libFilePath).replace(/\.[^.]+$/, '').replace(/["\x00-\x1f\x7f]/g, '').replace(/<io>/gi, '(io)');
    const sidecarLangToken = (s) => (resolveLang(s) || 'und').replace(/[^a-z0-9-]/g, '').slice(0, 32) || 'und';
    // videoBase is the one part NOTHING bounds - it is the user's own filename, legally ~250 bytes on ext4/APFS/NTFS, and the shortest suffix either plugin
    // appends is ~11 bytes. So each caller must measure the FINISHED name against this cap and refuse that one sidecar, exactly as it refuses an unsafe path.
    // The refusal has to be at the caller because the two differ in what they do next; trimming videoBase instead is NOT an option, since sub_worker's
    // parseSidecar anchors on it to read the name back and a trimmed one would extract, strip the track, and then be unrecognisable for reimport.
    const NAME_BYTE_CAP = 255;
    // ===== END SHARED: sidecar path derivation =====

    // ===== SHARED [clean_and_remux, sub_worker]: sidecar placement =====
    // -=-=-= nodeConfig / isUnmappedNode / serverSidePath  [clean_and_remux, sub_worker] =-=-=-
    // Where a sidecar lands depends on the node. A MAPPED node sees the real library, so a sidecar emitted as an extra output of Tdarr's own ffmpeg run
    // lands in it - and sidecar + strip are outputs of the SAME command, so they succeed or fail together. An UNMAPPED node works in a mirror and uploads
    // only the transcode RESULT back - a sidecar written beside it is discarded while the strip succeeds, the one shape that loses subtitle content.
    // nodeType is the authority; a filesystem probe false-passes, because the mirror genuinely is a writable directory holding a real copy of the video.
    const nodeConfig = otherArguments?.configVars?.config || {};
    const isUnmappedNode = String(nodeConfig.nodeType || '').toLowerCase() === 'unmapped';
    // A node path -> the server's own path for it, via the translators Tdarr auto-populates on an unmapped node; longest node prefix wins. '' means no
    // translator claims the path - the destination is unknowable, and a caller must refuse the export instead of inventing one.
    const serverSidePath = (p) => {
        const hit = (Array.isArray(nodeConfig.pathTranslators) ? nodeConfig.pathTranslators : [])
            .filter((t) => t && t.node && String(p).startsWith(String(t.node)))
            .sort((a, b) => String(b.node).length - String(a.node).length)[0];
        return hit ? String(hit.server) + String(p).slice(String(hit.node).length) : '';
    };

    // -=-=-= sidecarExistsRemote / placeSidecars  [clean_and_remux, sub_worker] =-=-=-
    // The unmapped route: Tdarr runs the preset only AFTER the plugin returns, so there is no post-ffmpeg hook - extraction happens HERE and must be
    // confirmed placed before the caller may strip the embedded stream. The API is gated server-side on "Allow unmapped Nodes and source/cache file access
    // through API", and the server cannot have handed this job to an unmapped node with that off - so no capability probe, and also why a MAPPED node must
    // keep writing directly (the option is off by default). curl through spawnSync because a classic plugin is synchronous. Values go through
    // --form-string so a comma/semicolon in a title can never be read as curl -F syntax; the file part names an index-built temp path, never the sidecar name.
    const nullDevice = process.platform === 'win32' ? 'NUL' : '/dev/null';
    // One generous ceiling for every spawn here - a hung ffmpeg or curl is killed rather than holding the worker forever. curl takes seconds and spawnSync
    // milliseconds; deriving one from the other keeps the two spellings from drifting.
    const SIDECAR_SPAWN_TIMEOUT_MS = 1800000;
    // Ceiling on the extraction's captured stderr. Exceeding it KILLS the child, so the run reports an extraction failure that never happened -
    // which is why it is named here beside the timeout rather than left as a bare literal at the spawn.
    const SIDECAR_SPAWN_MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
    const SIDECAR_SPAWN_TIMEOUT_S = String(SIDECAR_SPAWN_TIMEOUT_MS / 1000);
    const CURL_FILESIZE_EXCEEDED = 63;   // curl's exit status when --max-filesize refuses a transfer
    // The server base URL, trailing slashes stripped. '' means the config carries no URL at all - "no route", never a request against an empty host.
    const serverApiUrl = () => String(nodeConfig.serverURL || '').replace(/\/+$/, '');
    // The API key authorises upload/download across the WHOLE library. As -H arguments it would sit in the process table (/proc/<pid>/cmdline is
    // world-readable on Linux, where this route almost always runs) for the life of the spawn - so the headers go in on STDIN as a curl config and argv
    // carries only `--config -`. No call site feeds curl a body via stdin, so it is free for this. Inside curl's double-quoted config syntax a backslash
    // or quote is escaped, and control characters - which would end the line and start a fresh directive - are dropped.
    const apiAuthKey = () => String(nodeConfig.apiKey || '').replace(/[\x00-\x1f\x7f]/g, '').replace(/([\\"])/g, '\\$1');
    const apiAuthArgs = () => (apiAuthKey() ? ['--config', '-'] : []);
    const apiAuthInput = () => {
        const key = apiAuthKey();
        return key ? `header = "x-api-key: ${key}"\nheader = "tdarrKey: ${key}"\nheader = "Authorization: Bearer ${key}"\n` : '';
    };
    // Is a non-empty sidecar already at this server path? Download is the only read the API offers, so the test IS a fetch - discarded to the null device,
    // or written to `saveTo` (a path in the caller's private staging directory) when the caller must judge the body - and measured with curl's own counters,
    // never buffered through spawnSync (a large body silently exceeds maxBuffer and fakes a failure). Not a yes or a no, because a caller's next step on
    // 'absent' is an upload, and the upload endpoint REPLACES whatever is there - possibly a sidecar the user has OCR'd or edited. So 'absent' needs a
    // completed request the server answered definitively: its File-not-found (HTTP 400), or a 200 with no body, which holds nothing to lose. Everything else
    // - no URL, a spawn error, a non-zero curl exit (connection refused, the -m timeout, a dropped transfer), a 5xx, a 501 - is 'unknown': the sidecar may
    // well be there, so the caller leaves it alone this pass instead of writing over it. Returns { state: 'present' | 'absent' | 'unknown' | 'over', why,
    // empty }: `why` is for the user's log line ('' unless 'unknown' or 'over'); `empty` marks the 200 with no body - a file IS there, holding nothing,
    // which no API route can delete (only DB-indexed media and cache paths are deletable), so a caller that writes under another name would leave it beside
    // the new one. `maxBytes`, when given, has curl refuse a larger file before fetching any of it, answered 'over': a file is there, never fetched whole on
    // every pass, and each caller says what it makes of one (measured: an 80 MiB file at an earlier spelling was downloaded in full).
    const sidecarExistsRemote = (dest, saveTo = '', maxBytes = 0) => {
        const { spawnSync } = require('child_process');
        const url = serverApiUrl();
        if (!url) return { state: 'unknown', why: 'the node config carries no server URL' };
        const cap = maxBytes ? ['--max-filesize', String(maxBytes)] : [];
        const r = spawnSync('curl', ['-sS', '-m', SIDECAR_SPAWN_TIMEOUT_S, ...cap, '-o', saveTo || nullDevice, '-w', '%{http_code} %{size_download}',
            ...apiAuthArgs(), '-X', 'POST', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ filePath: dest }), `${url}/api/v2/file/download`],
            { encoding: 'utf8', timeout: SIDECAR_SPAWN_TIMEOUT_MS, input: apiAuthInput() });
        if (r.error) return { state: 'unknown', why: `the existence check failed (${r.error.code || r.error.message})` };
        if (maxBytes && r.status === CURL_FILESIZE_EXCEEDED) return { state: 'over', why: `it is over the ${maxBytes}-byte limit` };
        if (r.status !== 0) return { state: 'unknown', why: `the existence check did not complete (curl exit ${r.status === null ? 'signalled' : r.status})` };
        const [code, got] = String(r.stdout || '').trim().split(/\s+/);
        if (code === '200') return Number(got) > 0 ? { state: 'present', why: '' } : { state: 'absent', why: '', empty: true };
        if (code === '400') return { state: 'absent', why: '' };
        return { state: 'unknown', why: `the server answered HTTP ${code || 'nothing'}` };
    };
    // -=-=-= uploadLibraryFile  [clean_and_remux, sub_worker] =-=-=-
    // The multipart POST to /api/v2/file/upload, in ONE place because the field ORDER is load-bearing: the server parses the stream as it arrives, so
    // filePath and fileSize must precede the file part or the upload is rejected as pathless. The 200 IS the verification - the server compares what it
    // wrote against fileSize. timeoutS is the caller's (a sidecar and a few-hundred-byte list differ by orders of magnitude). Returns { ok: true }, else
    // { ok: false, why } - plus empty: true for the one failure that is a VERDICT, not a fault: a staged file with no bytes. Callers key on that flag;
    // the prose in `why` is for the user, and nothing may re-derive meaning from its wording.
    const uploadLibraryFile = (dest, localPath, timeoutS) => {
        const { spawnSync } = require('child_process');
        const url = serverApiUrl();
        if (!url) return { ok: false, why: 'the node config carries no server URL to upload through' };
        let size = 0;
        try { size = fs.statSync(localPath).size; } catch (e) { size = 0; }
        if (!size) return { ok: false, empty: true, why: 'extraction produced no data' };
        const up = spawnSync('curl', ['-sS', '-m', String(timeoutS), '-o', nullDevice, '-w', '%{http_code}', ...apiAuthArgs(),
            '--form-string', `filePath=${dest}`, '--form-string', `fileSize=${size}`, '--form-string', `nodeID=${String(nodeConfig.nodeID || '')}`,
            '-F', `file=@${localPath}`, `${url}/api/v2/file/upload`], { encoding: 'utf8', timeout: Number(timeoutS) * 1000, input: apiAuthInput() });
        const code = String(up.stdout || '').trim();
        if (!up.error && code === '200') return { ok: true };
        return { ok: false, why: `upload rejected (${up.error ? (up.error.code || up.error.message) : `HTTP ${code || 'no response'}`})` };
    };
    // Extract every pending sidecar in ONE ffmpeg pass (even a tiny subtitle stream demuxes the whole container), then upload each. Returns the names
    // genuinely in the library - a caller may strip only those; anything in `failed` keeps its embedded stream, exactly as a refused export does. `empty`
    // names the subset whose extraction produced zero bytes - an answer about the source, not a transport fault, memoisable so no later pass pays for the
    // same decode. A Set precisely so nobody has to read it back out of a prose message. A job's `beforeUpload`, where it carries one, runs on its staged
    // output ahead of its upload: '' lets the upload go on, anything else is why it must not, and the job fails with it as a refused upload does.
    const placeSidecars = (jobs) => {
        const os = require('os');
        const { spawnSync } = require('child_process');
        const placed = new Set(); const failed = new Map(); const empty = new Set();
        const tmpExt = (name) => path.extname(name).replace(/[^.a-z0-9]/gi, '');   // from our own table-driven extension, so the temp name stays ours alone
        const failAll = (why) => { for (const j of jobs) failed.set(j.name, why); return { placed, failed, empty }; };
        const url = serverApiUrl();
        if (!url) return failAll('the node config carries no server URL to upload through');
        // A PRIVATE staging directory: os.tmpdir() is world-writable on Unix, so a predictable name can be pre-created as a symlink by another local
        // user and ffmpeg's -y then writes THROUGH it, as the Tdarr user. mkdtemp's 0700 directory closes that window outright. Inside it names stay
        // trivially short - still from our own extension table, never the sidecar name.
        let stageDir = '';
        try { stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_sidecar_')); }
        catch (e) { return failAll(`could not create a staging directory (${e && e.message ? e.message : e})`); }
        const staged = jobs.map((j, i) => ({ ...j, tmp: path.join(stageDir, `${i}${tmpExt(j.name)}`) }));
        // Best effort: a staging directory left behind is harmless, and failing the placement over it would lose the sidecars it just uploaded.
        const clearStaged = () => { try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch (e) { /* see above */ } };
        const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', String(file._id || file.file || '')];
        for (const j of staged) args.push(...j.args, j.tmp);
        const ff = spawnSync(ffmpegPathOf(otherArguments), args,
            { encoding: 'utf8', timeout: SIDECAR_SPAWN_TIMEOUT_MS, maxBuffer: SIDECAR_SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' });
        if (ff.error || ff.status !== 0) {
            const why = ff.error ? `extraction failed (${ff.error.code || ff.error.message})`
                : `extraction failed (ffmpeg exit ${ff.status}: ${logSafe(String(ff.stderr || '').trim())})`;
            clearStaged();
            return failAll(why);
        }
        for (const j of staged) {
            const held = j.beforeUpload ? j.beforeUpload(j.tmp) : '';
            if (held) { failed.set(j.name, held); continue; }
            const up = uploadLibraryFile(j.dest, j.tmp, SIDECAR_SPAWN_TIMEOUT_MS / 1000);
            if (up.ok) { placed.add(j.name); continue; }
            if (up.empty) empty.add(j.name);
            failed.set(j.name, up.why);
        }
        clearStaged();
        return { placed, failed, empty };
    };
    // -=-=-= fileHasBytes  [clean_and_remux, sub_worker] =-=-=-
    // Is ANYTHING at a sidecar's name? The first of two questions both plugins ask before a destructive step - clean_and_remux drops an embedded subtitle
    // only because a sidecar is supposed to hold it, and sub_worker strips one for the same reason. Zero bytes counts as ABSENT: a killed export leaves
    // one (measured on 8.1.2 - a small srt is still fully buffered when the run dies), and trusting it strips the only copy. Any stat failure is absent
    // too, so a permission error re-extracts rather than silently dropping. Whether what IS there holds the whole subtitle is the second question, and
    // size cannot answer it (a byte-truncated raw .sup reads as valid - measured): see the subtitle cue span section. Shared so a refinement cannot land
    // on one plugin's copy and leave the other answering differently about the same file.
    const fileHasBytes = (p) => { try { return fs.statSync(p).size > 0; } catch (e) { return false; } };
    // -=-=-= isSymlinkAt  [clean_and_remux, sub_worker] =-=-=-
    // Is the entry at a sidecar's library name a symbolic link? Asked before either question above, because both plugins write a sidecar as an extra output
    // of Tdarr's ffmpeg run and ffmpeg opens an output THROUGH a link (no O_NOFOLLOW - verified on 8.1.2): one planted at the predictable name, pointing at
    // a file that does not exist, has the export create that file wherever the link points, as the Tdarr user, holding bytes the media supplier chose.
    // existsSync and stat follow the link, so a dangling one reads as absent - hence lstat. A link found here is refused, never followed or deleted: the
    // name is ours, so a link at it was planted. Only the pre-planted link is closed; one created between the plugin returning and ffmpeg's open() is not.
    const isSymlinkAt = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch (e) { return false; } };
    // ===== END SHARED: sidecar placement =====

    // ===== SHARED [clean_and_remux, sub_worker]: subtitle cue span =====
    // -=-=-= SIDECAR_HASH_MAX  [clean_and_remux, sub_worker] =-=-=-
    // The ceiling on subtitle text read whole into memory - a sidecar, an embedded track decoded to a temp file, a bundle's subtitle; why 64 MiB and why
    // each write-time -fs sits one byte above it is explained at sub_worker's embeddedTextHashes.
    const SIDECAR_HASH_MAX = 64 * 1024 * 1024;
    // -=-=-= hmsSeconds  [clean_and_remux, sub_worker] =-=-=-
    // A [H:]MM:SS[.,]fff stamp in seconds - a cue's timing (srt's decimal comma folded to a point) or a Matroska DURATION statistics tag (clean_and_remux's
    // test for a track with no event), a missing one reading 0.
    const hmsSeconds = (stamp) => String(stamp || '').trim().replace(',', '.').split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
    // -=-=-= cueSpan  [clean_and_remux, sub_worker] =-=-=-
    // How many cues decoded subtitle text holds, where the LAST one ends, and where the last to START starts, in seconds: { cues, end, last }. Whether a
    // copy already on disk is the whole subtitle or only its start - a run that FAILS partway (an ffmpeg error, not a kill) still finalises every output,
    // so its copy is well-formed and simply stops early, which no size or parse test can see, while a user's edit keeps the timeline. Both plugins hold a
    // copy to `last`, never `end`: a cue held past the cut (a sign to the end) leaves the end where it was (measured on 8.1.2: a failed extract kept 359 of
    // 401 cues and the stream's end), and ffmpeg decodes an ASS in script order, so the last line need not be the last cue (a sign typeset after the
    // dialogue). srt/vtt cues are their '-->' timing lines, the start the token ahead of the arrow; ass/ssa cues their Dialogue lines, whose Start and End
    // are the second and third fields in both formats. Untrusted text up to SIDECAR_HASH_MAX, so it is cut into lines first and each piece tested with an
    // anchored or literal-led pattern - nothing here can backtrack across lines (sub_worker's hasNoCues says what an unanchored ^\s* costs).
    const cueSpan = (text, ext) => {
        const ass = ext === 'ass' || ext === 'ssa';
        let cues = 0; let end = 0; let last = 0;
        for (const line of String(text).split(/\r\n|[\n\r\u2028\u2029]/)) {
            const m = ass ? /^[^\S\r\n\u2028\u2029]*Dialogue\s*:[^,]*,([^,]*),([^,]*),/i.exec(line)
                : /-->[ \t]*((?:\d+:)?\d{1,2}:\d{1,2}[.,]\d{1,3})/.exec(line);
            if (!m) continue;
            const t = hmsSeconds(ass ? m[2] : m[1]);
            if (!Number.isFinite(t)) continue;
            cues += 1;
            if (t > end) end = t;
            // The start: Dialogue's second field, or the whitespace-free token ahead of the arrow, held to a stamp's shape before it is read.
            const ahead = ass ? m[1] : line.slice(0, m.index).trimEnd();
            const from = ass ? ahead : ahead.slice(Math.max(ahead.lastIndexOf(' '), ahead.lastIndexOf('\t')) + 1);
            const s = ass || /^(?:\d+:)?\d{1,2}:\d{1,2}[.,]\d{1,3}$/.test(from) ? hmsSeconds(from) : NaN;
            if (s > last) last = s;
        }
        return { cues, end, last };
    };
    // -=-=-= subTextForHash / subTextHash  [clean_and_remux, sub_worker] =-=-=-
    // The text every content hash (subTextHash) is taken of, so a sidecar's own text, its round trip and an embedded extraction compare like for like;
    // cueTextKey, which leaves timing out, is the other key. It undoes ffmpeg's cheap-to-undo rewrites, measured on 7.1.4: CRLF folds to LF, a UTF-8 BOM is
    // dropped, a missing final blank line is added, and cue numbers are RENUMBERED from 1 (same byte COUNT, different bytes - a size check cannot even hint
    // at it). The srt encoder writes LF alone (8.1.2; 7.1.4 wrote CRLF inside a multi-line cue), so the fold is for a CRLF sidecar a user or an older build
    // wrote. So an ordinary CRLF, gap-numbered .srt matches on its OWN text, the match that proves an import lost nothing; everything else ffmpeg rewrites is
    // left to sub_worker's sidecarRoundTripHash. Two traps, both deliberate: (1) only a numeric line IMMEDIATELY PRECEDING a "-->" line is dropped, because
    // that is structurally the cue number - dropping every standalone numeric line would delete a cue whose text is literally "7" and make two different
    // subtitles collide; (2) ass is normalised only for its BOM, line endings and trailing whitespace, never reduced to its Dialogue: lines, which would hash
    // two subtitles differing only in typesetting alike. trimEnd, never /\s+$/: that pattern is start-unanchored, so V8 retries it from every offset inside
    // an interior whitespace run - O(n^2) on the 64 MiB these buffers are capped at (measured 12.7 s at an 80 KB run; trimEnd does 4 MiB in 5.6 ms). trimEnd
    // strips exactly the JS \s set - verified over every code point U+0000-U+10FFFF, BOM and U+2028/2029 included - so hashes are unchanged.
    const subTextForHash = (buf, ext) => {
        const t = buf.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        const e = String(ext || '').toLowerCase().replace(/^\./, '');
        if (e !== 'srt' && e !== 'vtt') return t.trimEnd();
        const lines = t.split('\n');
        return lines.filter((ln, i) => !(/^\d+$/.test(ln.trim()) && String(lines[i + 1] || '').includes('-->'))).join('\n').trimEnd();
    };
    // The identity every sidecar comparison keys on: the sha1 of the normalised text above.
    const subTextHash = (buf, ext) => require('crypto').createHash('sha1').update(subTextForHash(buf, ext)).digest('hex');
    // -=-=-= CUE_TIMING / cueTexts / cueTextKey  [clean_and_remux, sub_worker] =-=-=-
    // An srt or vtt timing line, one anchored pattern per line: its indent, start stamp, arrow, end stamp and the rest (cue settings), in groups 1-5.
    const CUE_TIMING = /^([ \t]*)((?:\d+:)?\d{1,2}:\d{1,2}[.,]\d{1,3})([ \t]*-->[ \t]*)((?:\d+:)?\d{1,2}:\d{1,2}[.,]\d{1,3})([\s\S]*)/;
    // The cue TEXTS of decoded subtitle text, in order - each cue's lines trimmed, its number, timing and settings left out. srt/vtt cues are the lines
    // after a '-->' line up to a blank one; ass/ssa cues the text after a Dialogue line's ninth comma. One pass over the lines, each tested with an anchored
    // pattern, since the text is untrusted and up to SIDECAR_HASH_MAX. `lasting` leaves out a cue whose stamps both read and end no later than it starts -
    // each format's own two stamps: an ass Dialogue's Start and End are its own pattern's groups 1 and 2, CUE_TIMING's groups 2 and 4.
    const cueTexts = (text, ext, lasting = false) => {
        const ass = ext === 'ass' || ext === 'ssa';
        const lasts = (start, end) => !lasting || start === undefined || !(hmsSeconds(end) <= hmsSeconds(start));
        const cues = []; let cur = null; let keep = true;
        for (const line of String(text).split(/\r\n|\r|\n/)) {
            if (ass) {
                if (!/^\s*Dialogue\s*:/i.test(line)) continue;
                let at = -1;
                for (let k = 0; k < 9; k += 1) { at = line.indexOf(',', at + 1); if (at < 0) break; }
                const m = /^\s*Dialogue\s*:[^,]*,([^,]*),([^,]*),/i.exec(line);
                if (at >= 0 && lasts(m?.[1], m?.[2])) cues.push(line.slice(at + 1).trim());
            } else if (line.includes('-->')) {
                if (cur && keep) cues.push(cur.join('\n'));
                const m = CUE_TIMING.exec(line);
                cur = []; keep = lasts(m?.[2], m?.[4]);
            } else if (!line.trim()) {
                if (cur && keep) cues.push(cur.join('\n'));
                cur = null;
            } else if (cur) cur.push(line.trim());
        }
        if (cur && keep) cues.push(cur.join('\n'));
        return cues;
    };
    // Those texts as one sha1: the same subtitle gives the same key whatever its timing (a mov_text -> srt conversion moves every cue about 21 ms, measured),
    // another track's text a different one.
    const cueTextKey = (text, ext) => require('crypto').createHash('sha1').update(cueTexts(text, ext).join('\n\n')).digest('hex');
    // -=-=-= timingApart  [clean_and_remux, sub_worker] =-=-=-
    // A subtitle apart from its timing: { key, times } - the sha1 of subTextForHash's text with each cue's two stamps blanked (an srt/vtt timing line keeps
    // its arrow and cue settings, an ass Dialogue line its other fields), and every cue's [start, end] in whole milliseconds, in order. Two subtitles with
    // one key differ in their timing alone (sub_worker's shiftedTrack). Each line is tested with one anchored pattern (CUE_TIMING; an ass Dialogue's own).
    const timingApart = (buf, ext) => {
        const e = String(ext || '').toLowerCase().replace(/^\./, '');
        const ms = (stamp) => Math.round(hmsSeconds(stamp) * 1000);
        const times = [];
        const rest = subTextForHash(buf, e).split('\n').map((line) => {
            const m = e === 'ass' || e === 'ssa' ? /^(\s*Dialogue\s*:[^,]*,)([^,]*),([^,]*)(,[\s\S]*)/i.exec(line) : CUE_TIMING.exec(line);
            if (!m) return line;
            const [a, b] = e === 'ass' || e === 'ssa' ? [m[2], m[3]] : [m[2], m[4]];
            times.push([ms(a), ms(b)]);
            return e === 'ass' || e === 'ssa' ? `${m[1]},${m[4]}` : `${m[1]}${m[3]}${m[5]}`;
        });
        return { key: require('crypto').createHash('sha1').update(rest.join('\n')).digest('hex'), times };
    };
    // -=-=-= untagged / untaggedCueKey  [clean_and_remux, sub_worker] =-=-=-
    // A cue's text without its tags (<i>, <font>) and {\...} overrides. Each pattern stops at the next bracket of its own kind, so the scan stays linear on
    // untrusted text.
    const untagged = (t) => t.replace(/<[^<>]*>|\{[^{}]*\}/g, '');
    // The cue texts a viewer sees as text, as one sha1: each cue's tags taken out (untagged), and a cue left with nothing left out. What is left the same
    // when ffmpeg rewrites a subtitle's tags: 8.1.2 keeps the <i> of a WebVTT <i.loud> in mov_text, where 7.1.4 dropped it (sub_worker's goneSinceImport),
    // and an mp4 conversion drops colour and position tags and a cue holding nothing else, and cuts an overlapping cue's end - measured on 8.1.2: an srt
    // extracted from Matroska and the mov_text track an mp4 conversion made of the same subtitle give one key, for colour tags and for a cue holding
    // only {\an8} or <i></i>, where keeping that empty cue gave two.
    const untaggedCueKey = (text, ext) => require('crypto').createHash('sha1').update(cueTexts(text, ext).map((t) => untagged(t).trim()).filter(Boolean)
        .join('\n\n')).digest('hex');
    // -=-=-= SHIFT_MAX_MS / cueTimesFit  [clean_and_remux, sub_worker] =-=-=-
    // The largest shift, in ms, by which every cue of a copy may sit from its subtitle's and still count as moved rather than re-timed. A container
    // conversion moves every cue of a subtitle by one constant: the audio's encoder delay an mp4 edit list holds, which Matroska writes into the
    // timestamps (measured on 7.1.4: 21 ms from an mp4 with 48 kHz aac, 23 ms at 44.1 kHz, 46 ms at 22.05 kHz, 44 ms from a HandBrake mp4). So does a build
    // change: 8.1.2 reads a Matroska file whose audio ffmpeg encoded (a CodecDelay) at a start that delay later than 7.1.4 did - aac 21 ms, ac3 and eac3 5,
    // mp2 10, opus 7 - so every sidecar 7.1.4 imported into or extracted from such a file reads that far from its track.
    const SHIFT_MAX_MS = 100;
    // Whether cue times `copy` are track's (timingApart's, in ms), every cue moved by one shift of at most SHIFT_MAX_MS, to within 10 ms (ASS's centisecond):
    // all of them (`all`), or its first ones, the copy's last end left out as a cut mid-cue can take it. Tried in the order each side is written, then in start
    // order, ties as written: a run killed partway leaves a sidecar cut in the order ffmpeg writes it, an ass in script order, while a run that fails partway
    // and a bundle's cut keep the cues that start first, and ffmpeg reads a bundle's out in script order (measured on 8.1.2: a plain ass written to 30 s, as a
    // run failing there finalises it, held the sign at 28.5 s but not the 30 s line typeset ahead of it; a bundle cut inside its cluster data held 198 of 400
    // lines and two signs typeset after them, which index by index were no prefix of the track's; in start order a plain ass cut ahead of a sign typeset after
    // its dialogue was none, nor, ties sorted by end, a copy cut after the first of two cues starting together). Matched to its first ones, the copy must hold
    // the track's cue texts there too (cueTexts, each side's paired by position with its own times, so the text a cut inside a timing line leaves pairs with
    // none), its last cue only the start of the track's - a cut mid-cue keeps that, with U+FFFD where it fell inside a character, and none where it fell among
    // an ass Dialogue line's fields, which timingApart reads as a cue and cueTexts does not - as cue times alone prove no cut (measured on 8.1.2: an untitled
    // eng track whose 10 cues start where the other's first 10 do read as that one's cut copy, its only copy held back with advice to delete it). `inside`
    // asks for the copy's last cue to hold strictly less of its text than the track's, none included: a cut inside the cue.
    const cueTimesFit = (copy, track, all, copyTexts = [], trackTexts = [], inside = false) => {
        if (!copy?.length || !track?.length || copy.length > track.length || (all && copy.length !== track.length)) return false;
        const lastHolds = (c, t) => (c === undefined ? !inside || (typeof t === 'string' && t.trim() !== '')
            : typeof c === 'string' && typeof t === 'string' && t.startsWith(c.replace(/\uFFFD$/, ''))
                && (!inside || c.replace(/\uFFFD$/, '').trimEnd() !== t.trimEnd()));
        const holds = (c, t, last) => (last ? lastHolds(c, t) : typeof c === 'string' && typeof t === 'string' && c === t);
        const fits = (order) => {
            const [a, b] = [[copy, copyTexts], [track, trackTexts]].map(([x, t]) => order(x.map(([s, e], i) => [s, e, t[i]])));
            if (!all && !a.every(([, , c], i) => holds(c, b[i][2], i === a.length - 1))) return false;
            let lo = Infinity; let hi = -Infinity;
            a.forEach(([s, e], i) => {
                for (const d of (all || i < a.length - 1 ? [b[i][0] - s, b[i][1] - e] : [b[i][0] - s])) { lo = Math.min(lo, d); hi = Math.max(hi, d); }
            });
            return hi - lo <= 10 && Math.max(-lo, hi) <= SHIFT_MAX_MS;
        };
        return fits((r) => r) || fits((r) => r.sort((p, q) => p[0] - q[0]));
    };
    // -=-=-= subtitleRecord  [clean_and_remux, sub_worker] =-=-=-
    // Decoded subtitle text (a Buffer in format ext: srt, vtt, ass or ssa) as everything a copy and its subtitle are compared on (copyVerdict): { sha1,
    // span, cues, timing, texts, untagged } - its hash (subTextHash), cueSpan, cue-text key (cueTextKey), text apart from its timing (timingApart), cue
    // texts one by one (cueTexts) and the cue texts a viewer sees (untaggedCueKey).
    const subtitleRecord = (buf, ext) => {
        const text = buf.toString('utf8');
        return { sha1: subTextHash(buf, ext), span: cueSpan(text, ext), cues: cueTextKey(text, ext), timing: timingApart(buf, ext), texts: cueTexts(text, ext),
            untagged: untaggedCueKey(text, ext) };
    };
    // -=-=-= copyVerdict  [clean_and_remux, sub_worker] =-=-=-
    // What a copy holding cues is worth against the subtitle it may have been taken from, both as subtitleRecord reads them - the one rule both plugins
    // hold a sidecar or bundle at a subtitle's name to before it may stand in for the subtitle. { state }: 'whole' when it holds the subtitle's cue texts,
    // tags aside, at any times (untaggedCueKey: its own text, a re-time, or what an mp4 conversion leaves of it), or its cue times with other text
    // (cueTimesFit: a text edit) - but not one whose last cue alone holds less of its text, which is 'short' - or the subtitle has no cue; 'short'
    // (+ last, streamLast) when its cues are the subtitle's first ones by their times and texts (cueTimesFit), fewer of them - with `lacks`, how many it
    // lacks, where the subtitle's last cue starts no later than the copy's (cues typeset after the cut, or starting together with its last), so its line
    // names the missing cues rather than two equal times - or (+ inside) its last cue holds strictly less of its text than the subtitle's cue does, as a
    // cut inside that cue leaves it (srt: inside its text or its end stamp; ass: among its fields) - a run that failed partway still finalises its
    // outputs, and an edit can cut the tail, so neither may take the only copy, and a cue held past the cut leaves the end where it was (cueSpan);
    // measured on 8.1.2 (a cut at every byte of a real subtitle's tail), a cut inside the last cue, or between the last few cues, read as a text edit,
    // trusted, or as another subtitle's copy; 'other' when it is none of these: another subtitle's copy a renumbering left at the name, or an edit of
    // both text and timing.
    const copyVerdict = (copy, track) => {
        const times = track.timing?.times;
        if (!track.span.cues || copy.untagged === track.untagged) return { state: 'whole' };
        const cut = (inside) => cueTimesFit(copy.timing?.times, times, false, copy.texts, track.texts, inside);
        const more = (times?.length || 0) - (copy.timing?.times?.length || 0);
        if (more > 0 && cut(false)) {
            return { state: 'short', last: copy.span.last, streamLast: track.span.last,
                lacks: Math.round(track.span.last * 100) > Math.round(copy.span.last * 100) ? 0 : more };
        }
        if (cut(true)) return { state: 'short', last: copy.span.last, streamLast: track.span.last, inside: true };
        if (cueTimesFit(copy.timing?.times, times, true)) return { state: 'whole' };
        return { state: 'other' };
    };
    // -=-=-= readBundleSubtitle  [clean_and_remux, sub_worker] =-=-=-
    // The subtitle inside a styled .mks bundle, decoded to ASS by ffmpeg into a private temp dir at the times the bundle stores (-copyts: ffmpeg otherwise
    // moves an input back by the start it reads, a bundle's first cue's time wherever it reads one - read so, a complete bundle whose first cue is late
    // reads as ending that much short of its stream), and the codec of each font attachment ffmpeg's input listing names ("Stream #0:1:
    // Attachment: ttf", measured on 8.1.2; 8.x appends ", start S" on a stream that starts after 0). { state: 'ok', buf, fonts }, or { state: 'unreadable',
    // opened } when ffmpeg RAN and could not decode it - opened when it got as far as listing the input ("Input #0"), as a bundle does whose subtitle is not
    // UTF-8 (decode exit 69; past about 19,000 cues its message per cue overflows the output cap, ENOBUFS, read the same once the input is listed), and
    // not for a bundle an interrupted export cut short before its cluster data, which never opens: 0 bytes exits 183, a cut inside the header elements 251
    // ("File ended prematurely"), a cut at 40 bytes or exactly at the first Cluster 187 ("End of file"; so does the header with no cluster a run whose OTHER
    // output failed at write_header leaves, on 7.1.4), while a bundle cut inside its cluster data opens with the cues before the cut,
    // exit 0 (all measured on 8.1.2 bar the write_header case) - or { state: 'unknown' } when it could not be judged (gone, or not a regular file - ffmpeg
    // blocks on a FIFO's -i until the timeout -, no temp dir, a spawn error or timeout, a read-out over the cap), where every caller keeps the answer it had
    // before it could look. Whenever ffmpeg ran, each also carries `start`: the start in seconds ffmpeg read off the bundle, from the input's own "  Duration:
    // ..., start: S" line, which an import adds back (-itsoffset). ffmpeg reads one only where it reads packets to name a stream - a font under a mimetype it
    // cannot name (font/ttf); under one it names (ttf) it prints none and moves nothing, read as 0 (both measured on 8.1.2).
    const readBundleSubtitle = (p) => {
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'awk_subbundle_')); } catch (e) { return { state: 'unknown' }; }
        const out = path.join(dir, 'b.ass');
        let res = { state: 'unknown' };
        try {
            const { spawnSync } = require('child_process');
            const r = fs.statSync(p).isFile() ? spawnSync(ffmpegPathOf(otherArguments), ['-hide_banner', '-y', '-loglevel', 'info', '-copyts', '-i', p,
                '-map', '0:s:0', '-c:s', 'ass', '-fs', String(SIDECAR_HASH_MAX + 1), out],
            { encoding: 'utf8', timeout: SIDECAR_SPAWN_TIMEOUT_MS, maxBuffer: SIDECAR_SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' }) : null;
            const overflow = r?.error?.code === 'ENOBUFS' && /^Input #0/m.test(String(r.stderr || ''));
            const listing = r && (!r.error || overflow) ? String(r.stderr || '').split('\n') : null;
            // The input's own line, at its two-space indent: a metadata line, at four or more, can hold any text.
            const duration = (listing || []).find((l) => l.startsWith('  Duration: ')) || '';
            const start = listing ? Number((/^ {2}Duration: [^,]*, start: (-?\d+(?:\.\d+)?)/.exec(duration) || [])[1] || 0) : undefined;
            const fonts = (listing || []).filter((l) => l.trimStart().startsWith('Stream #') && l.includes(': Attachment:'))
                .map((l) => l.split(': Attachment:')[1].trim().split(/[\s,]/)[0]);
            if (listing && (overflow || r.status !== 0)) res = { state: 'unreadable', opened: /^Input #0/m.test(String(r.stderr || '')), start };
            else if (listing) {
                res = fs.statSync(out).size <= SIDECAR_HASH_MAX ? { state: 'ok', buf: fs.readFileSync(out), fonts, start } : { state: 'unknown', start };
            }
        } catch (e) { /* not judged - the caller keeps its old answer */ }
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return res;
    };
    // -=-=-= SUBTITLE_LEAD_MAX_S / subtitleLead  [clean_and_remux, sub_worker] =-=-=-
    // How far an export of subtitle s lands out of time against its video and audio, from the start_time values ffprobe gives the streams and the file:
    // { lead, beforeFile, av, own, file, holder } in seconds. ffmpeg starts a file at its earliest timed stream - video, audio, a cover-art video track - or
    // at its earliest subtitle, text or image, when that is less than 1 s ahead of them, and every remux takes that start off each packet; a subtitle
    // further ahead goes negative, and the Matroska muxer moves its whole export forward to 0. A sidecar or a bundle so carries its cues from the earlier of
    // the file's start and the subtitle's own, while the file, once whatever started it ahead of the picture is fixed or gone, starts with its video and
    // audio (`av`, cover art left out). `lead` is the gap. Measured on 8.1.2 through both plugins' round trips: leads of 2.5 and 0.3 s landed 2.5 and
    // 0.3 s late in srt, WebVTT, ASS and bundles alike and 2.5 and 0.28 s late in image sidecars (.sup), as did a track starting after the picture beside
    // a subtitle 0.3 s ahead, and one beside a cover-art track 1 s ahead (1 s late). Sidecars taken while a track ahead of the picture stayed in the file
    // and held its start - its own, under remove_source=false, or a PGS beside it - kept in time only until that track was fixed as its refusal asks,
    // then landed 0.3 s late; so the lead counts from the picture whatever the file keeps. `beforeFile` is how far it starts ahead of the file's own start, 1 s
    // or more where it is not 0; an mp4 conversion or copy of such a track goes wrong in the file itself (measured: a converted srt's cues 1.0 s early
    // and stretched at leads of 1.2 and 2.5 s, in time at 0.3 and 0.9 s; a VobSub or mov_text copied 2.5 s ahead lost 2 of 6 display sets or 1 of 5
    // cues and the rest moved, in time at 0.3 s). `holder` names what sets the export's start, for the refusal's words. A missing value reads as no lead.
    // SUBTITLE_LEAD_MAX_S is the lead an export may carry: above every lead ordinary files showed by this formula - in 2539 files, 35 of 1434 text subtitle
    // streams led at all, by 0.017-0.023 s, where mp4 audio priming or a Matroska cover-art track or other subtitle starts the file that little ahead, and
    // broadcast DVB and teletext subtitles by 0.085-0.208 s - and below the least measured to land late (0.3 s).
    const SUBTITLE_LEAD_MAX_S = 0.25;
    const subtitleLead = (s, streams, format) => {
        const startOf = (x) => Number.parseFloat(x?.start_time);
        const file = startOf(format);
        // ffprobe fills an unprobed Matroska track's start_time and duration with the file's - its probe read no packet of the track, which so starts past
        // the probe window - so such a start is read as unknown: it neither leads, nor holds the file's start, nor stands for the picture's.
        const filled = (x) => /matroska/i.test(String(format?.format_name || '')) && Number.isFinite(Number.parseFloat(x?.duration)) && startOf(x) === file;
        const isAv = (x) => ['video', 'audio'].includes(codecTypeOf(x)) && !isCoverArt(x);
        const avs = streams.filter((x) => isAv(x) && !filled(x)).map(startOf).filter(Number.isFinite);
        const own = filled(s) ? NaN : startOf(s);
        if (!avs.length) return { lead: 0, beforeFile: 0, av: 0, own, file, holder: null };
        const av = Math.min(...avs);
        const from = Math.min(...[file, own].filter(Number.isFinite), av);
        // 'self' where the subtitle's own start is where its export starts; otherwise the stream holding the file's start ahead of the picture, or null.
        const self = Number.isFinite(own) && !(file < own);
        const ahead = streams.filter((x) => !isAv(x) && ['video', 'subtitle'].includes(codecTypeOf(x)) && !filled(x) && startOf(x) >= file && startOf(x) < av);
        const holder = self ? 'self' : ahead.sort((a, b) => startOf(a) - startOf(b))[0] || null;
        return { lead: Math.max(0, av - from), beforeFile: Number.isFinite(file) && Number.isFinite(own) ? Math.max(0, file - own) : 0, av, own, file, holder };
    };
    // -=-=-= leadWords / leadRemedy  [clean_and_remux, sub_worker] =-=-=-
    // The refusal's opening, worded once for both plugins: the subtitle's own start ahead of the picture, or the file's, naming the stream that holds it - a
    // cover-art track as one.
    const leadWords = (what, l) => {
        if (l.holder === 'self') return `This ${what} starts ${(l.av - l.own).toFixed(2)} s ahead of the video and audio, which start at ${l.av.toFixed(2)} s`;
        const by = !l.holder ? '' : isCoverArt(l.holder) ? `, at its cover-art track (stream ${l.holder.index})`
            : `, at the first cue of subtitle stream ${l.holder.index}`;
        return `This file starts ${(l.av - l.file).toFixed(2)} s ahead of its video and audio, which start at ${l.av.toFixed(2)} s${by}`;
    };
    // The refusal's remedy. Measured on 8.1.2: with the refused track's cues ahead of the picture deleted, or moved to start with it, its own export kept
    // each cue in time on every route measured (srt, WebVTT, ASS, bundle, .sup), and a file whose cover art is an attachment rather than a track starts
    // with its video and audio. Either moves the file's start, which is why the lead counts from the picture (subtitleLead).
    const leadRemedy = (l) => {
        if (l.holder === 'self') return `delete or move its cues before ${l.av.toFixed(2)} s and remux`;
        if (!l.holder) return `remux it so nothing starts before ${l.av.toFixed(2)} s`;
        return isCoverArt(l.holder) ? 'remux it with its cover art as an attachment rather than a track'
            : `delete or move the cues of subtitle stream ${l.holder.index} before ${l.av.toFixed(2)} s and remux`;
    };
    // ===== END SHARED: subtitle cue span =====

    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker]: language display name =====
    // -=-=-= langDisplayName  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
    // Memoised ICU DisplayNames (built once, reused): the recognised English name for an ALREADY-normalised language code, or '' for a non-language/unknown
    // code. A fresh ICU instance per call is wasteful. Each caller normalises the token first - clean_and_remux via shortLang (tag recognition),
    // audio_clean, stream_ordering and sub_worker via langKey (free-text language-list validation / sidecar name recognition).
    const langDisplayName = (() => {
        let dn = null;
        return (code) => {
            try { dn = dn || new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }); return dn.of(code) || ''; }
            catch (e) { return ''; }
        };
    })();
    // ===== END SHARED: language display name =====
    // #endregion

    // #region SHARED helpers (1 section: iso639-1 to iso639-2 map)
    // ===== SHARED [audio_clean, clean_and_remux, sub_worker]: iso639-1 to iso639-2 map =====
    // -=-=-= ISO639_1_TO_2  [audio_clean, clean_and_remux, sub_worker] =-=-=-
    // ISO 639-1 (2-letter) -> ISO 639-2/T (terminologic 3-letter), complete for every current 639-1 code; each row verified to name the same language via ICU.
    // Both writers map to /T for an mp4 target (its mdhd stores only a 3-letter code): clean_and_remux via toCanonicalTag/method_tag_language, sub_worker via
    // to6392T on subtitle import.
    const ISO639_1_TO_2 = {
        aa:'aar',ab:'abk',ae:'ave',af:'afr',ak:'aka',am:'amh',an:'arg',ar:'ara',as:'asm',av:'ava',ay:'aym',az:'aze',ba:'bak',be:'bel',bg:'bul',
        bh:'bih',bi:'bis',bm:'bam',bn:'ben',bo:'bod',br:'bre',bs:'bos',ca:'cat',ce:'che',ch:'cha',co:'cos',cr:'cre',cs:'ces',cu:'chu',cv:'chv',
        cy:'cym',da:'dan',de:'deu',dv:'div',dz:'dzo',ee:'ewe',el:'ell',en:'eng',eo:'epo',es:'spa',et:'est',eu:'eus',fa:'fas',ff:'ful',fi:'fin',
        fj:'fij',fo:'fao',fr:'fra',fy:'fry',ga:'gle',gd:'gla',gl:'glg',gn:'grn',gu:'guj',gv:'glv',ha:'hau',he:'heb',hi:'hin',ho:'hmo',hr:'hrv',
        ht:'hat',hu:'hun',hy:'hye',hz:'her',ia:'ina',id:'ind',ie:'ile',ig:'ibo',ii:'iii',ik:'ipk',io:'ido',is:'isl',it:'ita',iu:'iku',ja:'jpn',
        jv:'jav',ka:'kat',kg:'kon',ki:'kik',kj:'kua',kk:'kaz',kl:'kal',km:'khm',kn:'kan',ko:'kor',kr:'kau',ks:'kas',ku:'kur',kv:'kom',kw:'cor',
        ky:'kir',la:'lat',lb:'ltz',lg:'lug',li:'lim',ln:'lin',lo:'lao',lt:'lit',lu:'lub',lv:'lav',mg:'mlg',mh:'mah',mi:'mri',mk:'mkd',ml:'mal',
        mn:'mon',mr:'mar',ms:'msa',mt:'mlt',my:'mya',na:'nau',nb:'nob',nd:'nde',ne:'nep',ng:'ndo',nl:'nld',nn:'nno',no:'nor',nr:'nbl',nv:'nav',
        ny:'nya',oc:'oci',oj:'oji',om:'orm',or:'ori',os:'oss',pa:'pan',pi:'pli',pl:'pol',ps:'pus',pt:'por',qu:'que',rm:'roh',rn:'run',ro:'ron',
        ru:'rus',rw:'kin',sa:'san',sc:'srd',sd:'snd',se:'sme',sg:'sag',si:'sin',sk:'slk',sl:'slv',sm:'smo',sn:'sna',so:'som',sq:'sqi',sr:'srp',
        ss:'ssw',st:'sot',su:'sun',sv:'swe',sw:'swa',ta:'tam',te:'tel',tg:'tgk',th:'tha',ti:'tir',tk:'tuk',tl:'tgl',tn:'tsn',to:'ton',tr:'tur',
        ts:'tso',tt:'tat',tw:'twi',ty:'tah',ug:'uig',uk:'ukr',ur:'urd',uz:'uzb',ve:'ven',vi:'vie',vo:'vol',wa:'wln',wo:'wol',xh:'xho',yi:'yid',
        yo:'yor',za:'zha',zh:'zho',zu:'zul',
    };
    // ===== END SHARED: iso639-1 to iso639-2 map =====
    // #endregion

    // #region SHARED helpers (2 sections: mov language table … mov language remap)
    // ===== SHARED [audio_clean, stream_ordering, sub_worker, video_clean]: mov language table =====
    // -=-=-= MOV_LANG  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // mov is the exception to writing a language into the output container (mp4 stores only lowercase 3-letter /T, mkv keeps the raw spelling). The QuickTime
    // muxer does not store the letters: mov_write_mdhd_tag looks the code up in ffmpeg's legacy Macintosh language table and writes 0x7fff ("unspecified") on
    // a miss, which the demuxer then excludes - so the track reads back with NO language at all, exit 0 and no warning from either side. That table predates
    // ISO 639-2/T and spells 15 of the 20 dual-spelling languages the /B way, so their /T spelling is precisely the one mov throws away (measured on
    // jellyfin-ffmpeg 8.1.2: nld/deu/zho land 0x7fff, dut/ger/chi land a real code; 106 of the 184 codes to6392T can emit are dropped). It spells four of
    // the others the /T way, so their /B spellings map back (fre -> fra, cze -> ces, rum -> ron, slo -> slk), and Maori has no row, as the table holds
    // it under no code. Each such row maps a spelling the muxer drops to the one it stores for the same language. Anyone extending this must re-measure
    // against the muxer: the table is a MIXTURE of /T and /B, so the ISO 639-2/B list is not a safe source. mp4/m4v/m4a pack the letters directly and keep
    // either spelling, which is why this is mov-only. Null-prototype so a container tag spelling an Object.prototype member ('constructor', '__proto__')
    // misses the table instead of resolving an inherited function.
    const MOV_LANG = Object.assign(Object.create(null), { sqi: 'alb', hye: 'arm', eus: 'baq', bod: 'tib', mya: 'bur', zho: 'chi', nld: 'dut', kat: 'geo',
        deu: 'ger', ell: 'gre', isl: 'ice', mkd: 'mac', msa: 'may', fas: 'per', cym: 'wel', fre: 'fra', cze: 'ces', rum: 'ron', slo: 'slk',
        // Rows of another kind: the table holds Norwegian only as the macrolanguage nor, not its two written forms, so Bokmål and Nynorsk (nob and nno, which
        // land 0x7fff) are written as nor - the language kept, the written form lost, and a .mov holds the two as one language. Every other language the muxer
        // drops still reads back with none: the table holds Swedish and Irish only as Mac codes ffmpeg spells sve and iri, which no plugin reads as a language.
        nob: 'nor', nno: 'nor' });
    // -=-=-= MOV_LANG_STORED  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // Every code the mov muxer's table holds: written into a .mov, these 97 read back as written and every other code reads back with no language - a census
    // of all 17,576 lower-case three-letter codes (and ENG, Eng, und and en, none stored) on jellyfin-ffmpeg 8.1.2, 2026-12-02. Swedish and Irish are there
    // only as the Mac codes sve and iri, so swe, gle, hrv, srp and fil, among others, land 0x7fff; MOV_LANG respells the ones the table holds another way.
    const MOV_LANG_STORED = new Set(['alb', 'amh', 'ara', 'arm', 'asm', 'aym', 'aze', 'baq', 'bel', 'ben', 'bul', 'bur', 'cat', 'ces', 'chi', 'dan', 'dut',
        'dzo', 'eng', 'epo', 'est', 'fin', 'fra', 'geo', 'ger', 'gre', 'grn', 'guj', 'heb', 'hin', 'hun', 'ice', 'ind', 'iri', 'ita', 'jav', 'jpn', 'kan',
        'kas', 'kaz', 'khm', 'kin', 'kir', 'kor', 'kur', 'lao', 'lat', 'lav', 'lit', 'mac', 'mal', 'mar', 'may', 'mlg', 'mlt', 'mol', 'mon', 'nep', 'nor',
        'nya', 'ori', 'orm', 'per', 'pol', 'por', 'pus', 'que', 'ron', 'run', 'rus', 'san', 'sin', 'slk', 'slv', 'smi', 'snd', 'som', 'spa', 'sve', 'swa',
        'tam', 'tat', 'tel', 'tgk', 'tgl', 'tha', 'tib', 'tir', 'tuk', 'tur', 'uig', 'ukr', 'urd', 'uzb', 'vie', 'wel', 'yid']);
    // -=-=-= movLangRespellArgs (+ movLangRespelled, movLangDropped, movLangRespellLog)  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The language writes a remux into .mov owes the tracks it copies or re-encodes: a .mov another tool wrote can hold a spelling the table lacks
    // (AVFoundation stores deu and nld), which the copy would lose, so each such language goes back in MOV_LANG's spelling and nothing else is touched (a
    // census of 400 spellings on jellyfin-ffmpeg 8.1.2: the muxer drops every key and stores every value). Matched by the language itself - the output stream
    // specifier m:language:<code> - so no output index is needed; a track whose language a run writes itself gets the same spelling (movLangCode).
    const movLangRespelled = (container, streams) => (container !== 'mov' ? [] : [...new Set(streams.map((s) => getTagCI(s?.tags, 'language')))]
        .filter((l) => MOV_LANG[l]));
    const movLangRespellArgs = (container, streams) => movLangRespelled(container, streams)
        .map((l) => ` -metadata:s:m:language:${l} language=${MOV_LANG[l]}`).join('');
    // The languages among `streams` a .mov write loses outright: a code the table stores under none (MOV_LANG_STORED), which the next pass reads as no
    // language (movLangReadBack); und already reads as none.
    const movLangDropped = (container, streams) => (container !== 'mov' ? [] : [...new Set(streams.map((s) => getTagCI(s?.tags, 'language')))]
        .filter((l) => String(l || '').trim() && String(l).toLowerCase() !== 'und' && !MOV_LANG_STORED.has(MOV_LANG[l] || l)));
    // One line per language the args respell among `streams`, the ones the output holds, so a language change the next pass reads is said; Bokmål and
    // Nynorsk (nob, nno) say that they merge. A language the .mov loses (movLangDropped) gets the same line, as written with no language.
    const movLangRespellLog = (container, streams) => movLangRespelled(container, streams).map((l) => `☐Writing ${l} as ${MOV_LANG[l]} - a .mov stores no`
        + ` ${l}${MOV_LANG[l] === 'nor' ? ', so Bokmål and Nynorsk both become Norwegian and can no longer be told apart' : ''}\n`).join('')
        + movLangDropped(container, streams).map((l) => `☒Writing ${logSafe(l)} as no language - a .mov stores no ${logSafe(l)}\n`).join('');
    // -=-=-= movLangReadBack  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // Stream s as the next pass reads its language after a .mov write, for an Expected results line: in MOV_LANG's spelling, or as und where the table
    // stores the code under none (MOV_LANG_STORED) - und, not no tag, so the source's own mediaInfo language does not stand in for it.
    const movLangReadBack = (container, s) => {
        const l = getTagCI(s?.tags, 'language');
        const back = container !== 'mov' || !l ? l : MOV_LANG_STORED.has(MOV_LANG[l] || l) ? MOV_LANG[l] || l : 'und';
        return back === l ? s : { ...s, tags: { ...(s.tags || {}), language: back } };
    };
    // ===== END SHARED: mov language table =====

    // ===== SHARED [audio_clean, sub_worker]: mov language remap =====
    // -=-=-= to6392T  [audio_clean, sub_worker] =-=-=-
    // Fold a language token to a lowercase 3-letter ISO 639-2/T code: langKey folds spelled names and 639-2/B onto the 2-letter key, which ISO639_1_TO_2 maps
    // to /T; an already-3-letter code (eng, fil, und) or an unmappable token is left as-is. Used where a 3-letter code is required - sub_worker's mp4-family
    // sidecar import (mdhd stores only /T) and the mov remap below - and it is the fold MOV_LANG expects. Mirrors clean_and_remux's toCanonicalTag
    // threeLetter(false).
    const to6392T = (lang) => { const key = langKey(lang); if (!key || key.length !== 2) return lang; return ISO639_1_TO_2[key] || lang; };
    // -=-=-= movLangCode  [audio_clean, sub_worker] =-=-=-
    // A language a run writes into a .mov: folded to /T, then to the spelling the mov table stores (MOV_LANG) - audio_clean on an audio language write,
    // sub_worker on a subtitle language write.
    const movLangCode = (lang) => { const t = to6392T(lang); return MOV_LANG[t] || t; };
    // ===== END SHARED: mov language remap =====
    // #endregion

    // #region SHARED helpers (4 sections: track title … sidecar name tokens)
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker, video_clean]: track title =====
    // -=-=-= HDLR_TYPE_FOURCCS / GENERIC_HANDLER_RES / nameTextOf / isGenericHandler  [all five] =-=-=-
    // A track HANDLER holds a name or a writing tool's boilerplate, and only a name is a title. On mp4 it is the one place a track name
    // survives an ffmpeg remux, which reads handler_name back and writes it again but not the udta/name box it writes a title into, which
    // ffprobe reads back only as a `name` tag no mp4 muxer writes again (jellyfin-ffmpeg 8.1.2); HandBrake --aname and MP4Box :name=
    // write the name there too. A copy of the handler-type fourcc ('soun') is boilerplate, compared exactly, as MediaInfoLib does.
    const HDLR_TYPE_FOURCCS = new Set(['vide', 'soun', 'sbtl', 'text', 'subt', 'subp', 'clcp', 'tmcd', 'meta', 'hint', 'data', 'mdta', 'mdir', 'pict',
        'auxv', 'twen', 'odsm', 'sdsm', 'ocsm', 'alis', 'url', 'mpeg']);
    // Boilerplate measured on 80 local mp4-family files: ffmpeg's own (VideoHandler, SoundHandler, SubtitleHandler; its source adds DataHandler,
    // TimeCodeHandler, ClosedCaptionHandler, HintHandler, PictureHandler, 'GoPro MET'), Apple's, Bento4's and GPAC's '... Handler', AVFoundation's
    // 'Core Media *' and MP4Box's '<import>@GPAC<ver>'. From writers' source or published dumps, unsampled: Android's SoundHandle, VideoHandle and MetadHandle,
    // Google's 'ISO Media file produced by Google Inc.', QuickTime's localised component names, the GoPro camera ones; any other tool's '... Handler' matches
    // /handler$/. The writers' spaced spellings of that word have a pattern of their own as well, since a title box holding one names no track
    // (boxNamesNothing): 8 of the 17 handler names in 47 corpus files ('Apple Sound Media Handler', 'Video Media Handler', 'Bento4 Video Handler', 'sound
    // handler' and kin), and, from the writers' source, unsampled, older MP4Box's 'GPAC ISO Video Handler', L-SMASH's, Mainconcept's and Apple's text and
    // subtitle components. All but /@gpac/ are ANCHORED: a name may hold the word ('Dog Handler Commentary'), and one read as boilerplate is erased. A
    // real name that ENDS in the word ('Commentary by the Dog Handler') is read as boilerplate all the same - the price of the catch-all, no such name
    // seen - and loses only its text, a role it names still reaching a flag, a sidecar token or the lost-roles line. Exempting a name that gives a role
    // would pass 'Closed Caption Handler' too.
    const GENERIC_HANDLER_RES = [/handler$/i,
        /^(?:apple |bento4 |gpac iso |l-smash |mainconcept )?(?:sound|video|audio|text|subtitle|closed caption)(?: media)? handler$/i,
        /^(sound|video|metad)handle$/i, /^core media /i, /@gpac/i, /^iso ?media file produced by /i, /^(gestionnaire|gestor|procedura|module) d/i,
        /^gopro (avc|aac|tcd|met|sos|h\.?265|hevc)$/i];
    // nameTextOf: a name as written (a handler's or a title's) less control bytes, U+FFFD and whitespace at both ends. A QuickTime-style writer can leave its
    // Pascal length byte in front of an ISO name (ffmpeg strips it only from a QuickTime file, mov.c mov_read_hdlr); from 128 bytes up ffmpeg keeps a mov
    // name's length byte, which ffprobe prints as U+FFFD (movLengthBytes); and escMeta writes a control byte as a space, so a name with one at its edge came
    // back with a space there and was rewritten on the next pass (measured: '\x05Hello World', two passes). An index walk: a /[...]+$/ strip backtracks from
    // every offset in a long interior run of the class, quadratic in a name nothing caps.
    const NAME_EDGE = /[\s\x00-\x1f\x7f\ufffd]/;
    const nameTextOf = (t) => {
        const s = String(t || '');
        let a = 0; let b = s.length;
        while (a < b && NAME_EDGE.test(s[a])) a += 1;
        while (b > a && NAME_EDGE.test(s[b - 1])) b -= 1;
        return s.slice(a, b);
    };
    const isGenericHandler = (h) => {
        const t = nameTextOf(h);
        return !t || HDLR_TYPE_FOURCCS.has(t) || GENERIC_HANDLER_RES.some((re) => re.test(t));
    };
    // -=-=-= rolesNamed  [all five] =-=-=-
    // The roles a name's words give a track of `type` (the classifiers' keywords, dispositionTypes) - or, with no type, a track of any type.
    const rolesNamed = (text, type) => Object.keys(dispositionTypes).filter((k) => k !== 'default'
        && (type === undefined || dispositionTypes[k].streams.includes(type))
        && matchesKeyword(String(text || '').normalize('NFC').toLowerCase(), dispositionTypes[k].keywords));
    // -=-=-= readContainer / MOV_WORD_START / movLengthBytes / handlerTextOf  [all five] =-=-=-
    // The container this pass reads, whatever it writes: mov length bytes (movLengthBytes) and MediaInfoLib's handler reading (handlerReading) depend on it.
    const readContainer = String(file?.container || '').toLowerCase().trim();
    // Where a word starts (dropLast): a letter before a lowercase letter; a capital word (capitals and digits) or a lone lowercase letter that no letter or
    // digit follows; a digit; an opening bracket or quote before a letter or digit.
    const MOV_WORD_START = /^(?:[A-Za-z]\p{Ll}|[A-Z][A-Z0-9]*(?![\p{L}\p{N}])|[a-z](?![\p{L}\p{N}])|[0-9]|[(\[{"'][\p{L}\p{N}])/u;
    // movLengthBytes: how many leading characters of a stored handler are length bytes ffmpeg wrote - 0 unless this pass reads a .mov, since only the mov muxer
    // writes one (an mp4, m4v or m4a handler is a C string, a matroska HANDLER_NAME plain text). From 128 bytes up ffmpeg reads a mov handler back with its
    // Pascal length byte and writes a new one in front on every remux (MOV_HANDLER_MAX_BYTES), so a grown name starts with a run of them, each the count of the
    // bytes after it mod 256: from 0x80 ffprobe prints one as U+FFFD, and from 256 bytes the count wraps, so a byte below 0x80 is that character (measured:
    // ffprobe and mediaInfo both read a 301-byte name as '-Main ...' and its next remux as '.-Main ...'). Memoized: a pass reads each many times.
    const lengthBytesCache = new Map();
    const movLengthBytes = (h) => {
        const s = String(h || '');
        if (readContainer !== 'mov') return 0;
        if (lengthBytesCache.has(s)) return lengthBytesCache.get(s);
        const run = /^[\x00-\x7f\ufffd]*/.exec(s)[0];
        let after = Buffer.byteLength(s, 'utf8') - 2 * (run.split('\ufffd').length - 1);
        // The run: each leading U+FFFD with 128 bytes or more after it (with fewer it is a character of the name - a byte that is no UTF-8, or a U+FFFE, which
        // ffprobe prints so), and each character below 0x80 equal to the count with 256 bytes or more after it (counts): as the run's first character always;
        // later, at once when the next character counts too, since two in a row are a run ffmpeg wrote ('lkjiCommentary' is a 361-byte 'Commentary ...' written
        // once and remuxed three times, measured); else as the run's last only where dropLast drops it.
        const counts = (i, left) => left >= 256 && run.charCodeAt(i) === (left & 0xff);
        // dropLast judges a run's last character. The bytes cannot tell a length byte from a letter equal to the count ('HGerman' is 'H' + 'German' or 'H' +
        // 'G' + 'erman'), and a dropped real letter loses any role it spells ('DCommentary' read as 'ommentary' lost /commentary), where a kept stray character
        // is what the name held before. So it is dropped when the name read without it gives every role (rolesNamed) the name with it gives and more
        // ('3210Commentary' reads 'Commentary'), kept in the opposite case ('EDCommentary', 'Commentary ...' remuxed twice, keeps its 'C'), and otherwise
        // dropped only when it starts no word (MOV_WORD_START).
        const more = (a, b) => a.length > b.length && b.every((k) => a.includes(k));
        const dropLast = (i) => {
            const kept = rolesNamed(s.slice(i)); const dropped = rolesNamed(s.slice(i + 1));
            return more(dropped, kept) || (!more(kept, dropped) && !MOV_WORD_START.test(s.slice(i)));
        };
        // Two residuals: a real length byte that ends a run, starts a word and changes no role stays as a stray character ('IHfeature' reads 'Hfeature'); and a
        // name whose first character is one less than its length byte (by coincidence: about one name in 256, from its first write) is read with the run going
        // on through it and each next character one less than the one before, the last judged by dropLast ('gfeature film' reads 'eature film').
        let n = 0;
        for (const c of run) {
            after -= 1;
            if (c === '\ufffd' ? after < 128 : !(counts(n, after) && (!n || counts(n + 1, after - 1) || dropLast(n)))) break;
            n += 1;
        }
        lengthBytesCache.set(s, n);
        return n;
    };
    const handlerTextOf = (h) => nameTextOf(String(h || '').slice(movLengthBytes(h)));
    // -=-=-= MAC_ROMAN_HIGH / macRoman  [all five] =-=-=-
    // The upper half of MediaInfoLib's MacRoman table (MediaInfo_Config.cpp Ztring_MacRoman), for a QuickTime Pascal string: a mov name "Ü" reads "√ú".
    const MAC_ROMAN_HIGH = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ\u2013\u2014“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ'
        + '\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
    const macRoman = (bytes) => Array.from(bytes, (x) => (x >= 0x80 ? MAC_ROMAN_HIGH[x - 0x80] : String.fromCharCode(x))).join('');
    // -=-=-= HANDLER_LEFT_OUT_MP4 / HANDLER_LEFT_OUT_MKV / partsOf / mediaInfoFill / handlerReading / handlerEchoes / mediaInfoShows  [all five] =-=-=-
    // How MediaInfoLib 23.07 builds a track's Title (File_Mpeg4_Elements.cpp moov_trak_mdia_hdlr and moov_udta_xxxx, File_Mpeg4.cpp Streams_Finish,
    // File_Mk.cpp; each rule measured on mediainfo.js 0.2.0). mp4 and mov: the handler's reading (handlerReading), then each udta name, joined ' / ' in that
    // order whatever the box order, a repeat kept ('English / English'). The reading is left out when it holds 'Handler' or ' handler' or starts 'Module ',
    // 'Gestionnaire ', 'Gestor ' or 'Procedura ' (every ffmpeg default named '...Handler', and names: 'Dog Handler Commentary', 'Module Three Lecture'; not
    // 'HANDLER Mix' or 'Handlebar'), and on mp4 when it is its own track's type (handlerReading). Matroska: the track title, then the HANDLER_NAME, left out
    // when it holds 'Handler', 'handler', 'vide' or 'soun' - so with no title tag the Title is the HANDLER_NAME alone or nothing.
    const HANDLER_LEFT_OUT_MP4 = /Handler| handler|^(?:Gestionnaire|Module|Gestor|Procedura) /;
    const HANDLER_LEFT_OUT_MKV = /Handler|handler|vide|soun/;
    // A Title or echo form in parts, each as nameTextOf has it, so a mov or matroska echo that keeps a leading control byte (MediaInfoLib gives those verbatim)
    // is the handler too. It is cut at ' / ' before anything is trimmed: trimmed first, a .mov name whose Pascal reading takes in an older length byte 0x0a or
    // 0x0d (' / English St') was a title '/ English St' that every plugin's carry wrote over the name (measured: a 266-byte name remuxed once).
    const partsOf = (t) => String(t || '').split(' / ').map(nameTextOf);
    // A value as MediaInfoLib stores it. Every value goes through Fill() (File__Analyze_Streams.cpp 838-993, each step measured on mediainfo.js 0.2.0), so
    // every echo form is compared as Fill leaves it. '\r\n', '\r' and '\n' become ' / ' (CarriageReturnReplace, MediaInfo_Config.cpp), and then ONE ' / ' left
    // at the end goes (measured: a .mov handler '\n\n' beside 'XY Mix' reads ' /  / XY Mix'). A plain value's leading U+FEFF go too, which nameTextOf trims
    // from every part. An empty value is not stored, and one made only of U+FEFF or U+FFFE throws: mediainfo.js returns an error for the file.
    const mediaInfoFill = (v) => {
        const breaks = (x) => {
            if (!/[\r\n]/.test(x)) return x;
            const t = x.replace(/\r\n|[\r\n]/g, ' / ');
            return t.endsWith(' / ') ? t.slice(0, -3) : t;
        };
        const t = breaks(String(v || ''));
        // A value that starts U+FFFE has every character's two low bytes swapped (U+FFFE U+6400 U+7500 U+6200 is stored 'dub') and its leading U+FEFF dropped,
        // and the line-break rule runs again on the result: a Title passes it in Fill's char* overload, then in the swap's own Fill call (U+FFFE 'Main' U+0A00
        // 'Mix' is stored as the swapped 'Main' and 'Mix' joined by ' / ').
        if (t.charCodeAt(0) !== 0xfffe) return t;
        const swap = (x) => String.fromCharCode(((x << 8) & 0xffff) | ((x >> 8) & 0xff));
        const swapped = Array.from(t, (c) => swap(c.codePointAt(0))).join('');
        let bom = 0;
        while (swapped.charCodeAt(bom) === 0xfeff) bom += 1;
        return breaks(swapped.slice(bom));
    };
    // The handler as MediaInfoLib reads it, before Fill (mediaInfoFill).
    const handlerReading = (s, stored) => {
        if (isMatroskaFamily(readContainer)) return stored;
        const raw = Buffer.from(stored, 'utf8');
        const n = raw.length;
        // On mov, as MacRoman. A name of 128 bytes or more keeps its length byte through every ffmpeg remux and gains a new one in front (movLengthBytes), and
        // MediaInfoLib reads all but the newest as MacRoman ahead of the name: a 131-byte name remuxed three times is four U+FFFD to ffprobe and "ÖÑÉ" + the
        // name to mediaInfo (bytes 133, 132, 131). From 256 bytes it reads the run verbatim, as ffprobe does - nothing when the newest byte is 0x80 or more,
        // which is no UTF-8, or, when that byte is below 0x20, that many bytes as MacRoman ('Dog ' for 260 bytes of 'Dog Handler ...').
        if (readContainer === 'mov') {
            const lengthBytes = movLengthBytes(stored);
            if (!lengthBytes) return macRoman(raw);
            const kept = Buffer.from(stored.slice(lengthBytes), 'utf8');
            const after = [...Array.from({ length: lengthBytes - 1 }, (_, i) => (kept.length + lengthBytes - 2 - i) & 0xff), ...kept];
            const newest = after.length & 0xff;
            if (after.length < 256) return macRoman(after);
            if (newest < 0x20) return macRoman(after.slice(0, newest));
            return newest >= 0x80 ? '' : stored;
        }
        // On mp4 a handler that is its own track's type ('soun' on audio, 'vide' on video, 'sbtl' on a mov_text) is left out.
        if (stored === { audio: 'soun', video: 'vide', subtitle: s.codec_name === 'mov_text' ? 'sbtl' : '' }[codecTypeOf(s)]) return '';
        // MediaInfoLib GUESSES an mp4 C string is a Pascal one when its first byte, as a length, equals the name's length or that less 1 (or less 2 with
        // padding after the NUL, which ffprobe hides: handlerEchoes), or is below 0x20, and reads that many bytes after it as MacRoman: an 85-byte
        // "The Director..." ('T' is 84) reads "he Director...", '\x03English' "Eng", and an 86-byte one whole unless a padding byte follows its NUL (measured).
        if (n > 1 && (raw[0] < 0x20 || raw[0] === n || raw[0] === n - 1)) {
            const size = raw[0] === n + 1 ? n : raw[0];
            return size <= n ? macRoman(raw.subarray(1, 1 + size)) : '';
        }
        return stored;
    };
    // Every form the handler's echo can take in the Title, each as Fill leaves it, in parts (partsOf); a form missing here reads as a title that outranks the
    // handler. The forms: the name as stored and as nameTextOf has it, each also as MacRoman - the stored one's MacRoman keeps its edges, since as MacRoman a
    // no-break space, BOM or ideographic space at an edge is no space nameTextOf trims ('Commentary' + U+00A0 reads "Commentary¬†", measured); a grown .mov
    // name, its edges included (they count in its length bytes), behind its older length bytes as MacRoman; MediaInfoLib's reading (handlerReading); the Pascal
    // guess from the length less 2 as well; and a name starting U+FFFD also as starting U+FFFE, which ffprobe prints as U+FFFD (the swap in mediaInfoFill).
    const handlerEchoes = (s, handler) => {
        const stored = String(handler || '');
        const raw = Buffer.from(stored, 'utf8');
        const n = raw.length;
        const lengthBytes = movLengthBytes(stored);
        const kept = Buffer.from(stored.slice(lengthBytes), 'utf8');
        const grown = Array.from({ length: Math.max(0, lengthBytes - 1) }, (_, i) => (kept.length + lengthBytes - 2 - i) & 0xff);
        const asStored = stored.charCodeAt(0) === 0xfffd ? [stored, String.fromCharCode(0xfffe) + stored.slice(1)] : [stored];
        const out = [...asStored.flatMap((t) => [t, nameTextOf(t)].flatMap((x) => [x, macRoman(Buffer.from(x, 'utf8'))])),
            macRoman([...grown, ...kept]), handlerReading(s, stored)];
        if (n > 1 && (raw[0] < 0x20 || (raw[0] >= n - 2 && raw[0] <= n))) out.push(macRoman(raw.subarray(1, 1 + Math.min(raw[0], n - 1))));
        return [...new Set(out.map((e) => partsOf(mediaInfoFill(e)).join(' / ')).filter(Boolean))];
    };
    // Whether MediaInfoLib shows the handler in the Title: its reading (handlerReading), judged by the read container's leave-out rule and not empty once Fill
    // has it - so a handler read as a single line break is not shown, and one of two or more is (mediaInfoFill). Measured: an mp4 handler '\x01\nXY Mix', read
    // as the one byte '\n', is not shown, so the title 'XY Mix / Part 2' keeps its first part; a 200-byte .mov 'Module ...' grown once reads '»Module ...', and
    // a 78-byte one on mp4 'odule ...': both shown. An mp4 name holding U+FFFD is taken as read (mediaInfoOwnTitleParts).
    const mediaInfoShows = (s, handler) => {
        const reading = handlerReading(s, String(handler || ''));
        return !!mediaInfoFill(reading) && !(isMatroskaFamily(readContainer) ? HANDLER_LEFT_OUT_MKV : HANDLER_LEFT_OUT_MP4).test(reading);
    };
    // -=-=-= mediaInfoText / edgeless / titleTagKey / titleTagText / titleTagInNamePlace / tagForms / printedAs / mediaInfoOwnTitleParts /
    //        trackNameBesideTitleTag / titleTagFate  [all five] =-=-=-
    // A mediaInfo value as text. mediainfo.js gives a value holding a control character as {"@dt": "binary.base64", "#value": <its UTF-8 in base64>}, not a
    // string (measured: a handler 'Tab<TAB>Name' is the Title {"@dt":"binary.base64","#value":"VGFiCU5hbWU="}); any other non-string reads as none. Taken as a
    // string, such a value threw and failed the file.
    const mediaInfoText = (v) => (typeof v === 'string' ? v
        : (v?.['@dt'] === 'binary.base64' ? Buffer.from(String(v['#value'] || ''), 'base64').toString('utf8') : ''));
    // The parts less the empty ones at either edge: a line break at either edge of a title box leaves an empty part there (mediaInfoFill), and kept,
    // '<LF>Commentary' read '/ Commentary', which every carry then wrote as the name (measured).
    const edgeless = (parts) => {
        let a = 0; let b = parts.length;
        while (a < b && !nameTextOf(parts[a])) a += 1;
        while (b > a && !nameTextOf(parts[b - 1])) b -= 1;
        return parts.slice(a, b);
    };
    // The key of a matroska per-track TITLE SimpleTag, or undefined. ffprobe shows one in the Name's place - the demuxer's dictionary replaces the Name's
    // 'title' with it, as 'TITLE', or under the Name's own key where the tag is spelled 'title' - or, carrying a TagLanguage, as 'TITLE-<lang>' beside the
    // Name, which an mkv copy keeps beside it and an mp4 one drops (measured: 'TITLE-ger'). A key in the Name's place wins; of several beside it, the last,
    // which MediaInfoLib appends (measured: 'TITLE-ger' then 'TITLE-fre' read 'Name / <fre>'). A 'title' key is the Name unless mediaInfo's Title shows
    // another (trackNameBesideTitleTag): read as the Name, 'Director Commentary' beside a 'title' SimpleTag 'Nederlands' lost its role to every remux.
    const titleTagKey = (s) => {
        if (!isMatroskaFamily(readContainer)) return undefined;
        const keys = Object.keys(s?.tags || {}).filter((k) => /^title(?:-[a-z]{2,3}(?:-[a-z0-9]+)*)?$/i.test(k));
        return keys.find((k) => k !== 'title' && !k.includes('-')) || keys.filter((k) => k.includes('-')).pop() || keys.find((k) => k === 'title');
    };
    const titleTagText = (s) => { const k = titleTagKey(s); return k ? String(s.tags[k] ?? '') : ''; };
    // Whether that tag sits in the Name's place: ffmpeg then writes it as the Name on every remux and keeps no TITLE tag beside a Name, so even a matroska
    // output keeps one title. One beside the Name only a write into another container, or a sidecar, drops.
    const titleTagInNamePlace = (s) => { const k = titleTagKey(s); return !!k && !k.includes('-'); };
    // A tag's text in the forms mediaInfo's Title can hold it, each compared as the Name is (mediaInfoOwnTitleParts): in parts as Fill leaves them, the
    // empty ones at either edge dropped (edgeless), and a leading U+FFFD read as U+FFFE too, which ffprobe prints so (the swap in mediaInfoFill). Compared
    // any other way a Name alone read as a second title in 6 of 68 builds (a leading line break or ' / ', a trailing ' / ', a leading U+FFFE); compared
    // so, in none of 76 (measured on mediainfo.js 0.2.0).
    const tagForms = (t) => {
        const x = String(t ?? '');
        const forms = x.charCodeAt(0) === 0xfffd ? [x, String.fromCharCode(0xfffe) + x.slice(1)] : [x];
        return [...new Set(forms.map((y) => edgeless(partsOf(mediaInfoFill(y))).join(' / ')))];
    };
    // Whether `read`, a text as mediaInfo reads it, is the one ffprobe prints as `printed`. The two decode some bytes apart: ffprobe prints U+FFFE and
    // U+FFFF as U+FFFD, which MediaInfoLib keeps, and a U+FFFD for each sequence that is no UTF-8, which MediaInfoLib may decode as one UTF-16 unit
    // (an overlong '/', each half of a CESU-8 pair) - so a U+FFFD there stands for any one unit. Read as a second title, a Name holding U+FFFE made
    // clean_and_remux repeat one mkv preset every pass, and an overlong or CESU-8 one cost a pass (measured on jellyfin 7.1.4 and mediainfo.js 0.2.0).
    const printedAs = (printed, read) => {
        if (printed.length !== read.length) return false;
        for (let i = 0; i < printed.length; i += 1) if (printed[i] !== read[i] && printed.charCodeAt(i) !== 0xfffd) return false;
        return true;
    };
    // The Title's parts without the handler's echo - the title box on mp4 and mov, the title on matroska - which roleFieldsLower reads as the one stored value
    // they are. The echo goes because the raw join welds boilerplate into a title ('Core Media Audio -> 2.0') no later pass can tell from one the user chose.
    // Stated residuals - five layouts are read as the usual one: a file title box ahead of the tracks leaves every handler out (MediaInfoLib reads a handler
    // into the Title only while the file has no title yet), so a title's first part repeating its handler is lost; a QuickTime data handler (minf) named
    // without 'Handler' joins second, its name read as part of the title (ffprobe shows only the media handler); and three lose a title's first part only when
    // it repeats the handler - an mp4 handler holding a byte that is no UTF-8 (MediaInfoLib reads no name, but ffprobe shows it as U+FFFD like a real one, so
    // it is taken as read), an mp4 handler padded after its NUL (guessed a Pascal string from the length less 2), and an mp4 subtitle other than mov_text named
    // its own handler type ('subp' on a dvd_subtitle beside 'subp / Part 2' reads 'Part 2'). Of the five, ffmpeg writes only the handler holding a byte that is
    // no UTF-8, when a copy carries the byte over.
    const mediaInfoOwnTitleParts = (s) => {
        let parts = partsOf(mediaInfoText(mediaInfoFor(s)?.Title));
        const handler = String(getTagCI(s?.tags, 'handler_name') || '');
        const mkv = isMatroskaFamily(readContainer);
        const titleKey = titleTagKey(s);
        let fromEnd = false;
        // The echo is removed ONCE, where MediaInfoLib puts it - from the front, and on matroska beside a title ffprobe shows from the end alone
        // ('Description / Audio' beside its HANDLER_NAME 'Description' is 'Description / Audio / Description', whose front removed left 'Audio / Description',
        // a role neither value gives, and audio_clean deleted the track; measured) - as a RUN of whole parts (a name holding ' / ' is several parts), never by
        // prefix, and only an echo MediaInfoLib shows: beside a handler it leaves out, the Title is all title ('Dog Handler Commentary / Part 2' beside that
        // handler reads whole). Once, so a title's own part equal to the handler stays ('Too Hot to Handle / Remix' beside the handler 'Too Hot to Handle');
        // removing every occurrence emptied a .mov name cut to 127 bytes at a ' / ', which reads 'cut / full name', down to its last part (measured). A string
        // comparison, linear in the title, since a title and a handler are both unbounded: on a 20,000-part title a window-by-window comparison took 0.75 s a
        // removal and 3.7 s a stream_ordering run, against 12 ms and 96 ms for this one (measured on an M-series Mac at load average about 5).
        if (handler && mediaInfoShows(s, handler)) {
            const joined = parts.join(' / ');
            const last = mkv && !!nameTextOf(getTagCI(s?.tags, 'title'));
            const at = (e) => (joined === e ? 1 : (last ? (joined.endsWith(` / ${e}`) ? -1 : 0) : (joined.startsWith(`${e} / `) ? 1 : 0)));
            const echo = handlerEchoes(s, handler).filter(at).reduce((a, e) => (e.length > a.length ? e : a), '');
            fromEnd = !!echo && at(echo) < 0;
            if (echo) parts = partsOf(at(echo) > 0 ? joined.slice(echo.length + 3) : joined.slice(0, -echo.length - 3));
        }
        // A matroska per-track TITLE SimpleTag (titleTagKey) is a second title, which MediaInfoLib puts after the Name as the Title's last part - or the
        // HANDLER_NAME there instead, whichever of the two SimpleTags comes last, since File_Mk.cpp stores both as one 'Title' key. So it is removed from the
        // end as the echo is, leaving the Name (measured: 'New Audio / Description of scenes' read as one name gave /description, and audio_clean deleted the
        // track) - unless the echo came off the end, when MediaInfoLib appended the handler and not the tag (measured: removed as well, the tag's text took
        // the Name 'Director Commentary / English' beside TITLE 'English' down to 'Director Commentary'). roleFieldsLower reads the tag as a field of its own.
        if (titleKey && !fromEnd) {
            const joined = parts.join(' / ');
            const tag = tagForms(s.tags[titleKey]).find((t) => t && joined.endsWith(` / ${t}`));
            if (tag) parts = partsOf(joined.slice(0, -tag.length - 3));
        }
        return edgeless(parts);
    };
    // A matroska track's one name where a per-track TITLE SimpleTag (titleTagKey) sits beside its Name, else '' - the Name being what is left of
    // mediaInfo's Title (mediaInfoOwnTitleParts) when no tag form is it (tagForms), the one place it shows where the tag is in its place. An
    // output that keeps one title - any remux of a tag in the Name's place (titleTagInNamePlace), else a write into another container or a
    // sidecar - writes it as the Name, so that name keeps both values' roles (rolesNamed): the Name alone when the tag gives none the Name lacks,
    // since players and media servers show the Name; else the two joined as mediaInfo joins them, 'Name / TITLE', or else 'TITLE / Name',
    // whichever reads exactly their roles together - a keyword can form across the join ('Main Audio / Description Commentary' reads 'audio
    // description'); else the Name, the roles only the tag gives lost (titleTagFate). Measured: read as the tag, 'Director Commentary' beside
    // 'German' was written over with 'German'; read as the Name alone, 'English' beside 'Director Commentary' made the commentary the default
    // audio. A line break in the Name comes back from mediaInfo's Title as ' / ' (mediaInfoFill), and the name is written so - a stated residual.
    const trackNameBesideTitleTag = (s) => {
        const key = titleTagKey(s);
        if (!key) return '';
        let name = mediaInfoOwnTitleParts(s).join(' / ').trim();
        const forms = tagForms(s.tags[key]);
        const tag = forms[0];
        // A 'TITLE-<lang>' on a track mediaInfo shows no Name for: ffprobe's title is the Name where there is one (mediainfo.js lists no tracks once
        // mkvpropedit has moved the Tracks element after the clusters, and read as no Name the tag replaced it - measured), else a named HANDLER_NAME
        // stands in for it, else the tag is the one name (measured: beside a later HANDLER_NAME mediaInfo's Title is that handler alone, and read so an
        // mp4 conversion lost the tag's role while Expected results promised it).
        if (!name && !titleTagInNamePlace(s)) {
            const handler = handlerTextOf(getTagCI(s.tags, 'handler_name'));
            name = nameTextOf(getTagCI(s.tags, 'title')) || (isGenericHandler(handler) ? '' : handler);
            if (!name) return tag;
        }
        // The Name is the tag where the two engines only decode one text apart (printedAs): compared as Fill and nameTextOf leave each, and with the tag
        // whole, since they trim a U+FFFD at an edge that mediaInfo read as a character (a CESU-8 pair opening the Name).
        const read = [name, ...tagForms(name.replace(/[\ufffe\uffff]/g, '\ufffd'))];
        if (!name || [...forms, String(s.tags[key] ?? '').trim()].some((f) => read.some((n) => printedAs(f, n)))) return '';
        const roles = (t) => rolesNamed(t, codecTypeOf(s)).sort().join();
        const both = [...new Set([...rolesNamed(name, codecTypeOf(s)), ...rolesNamed(tag, codecTypeOf(s))])].sort().join();
        return roles(name) === both ? name : [`${name} / ${tag}`, `${tag} / ${name}`].find((t) => roles(t) === both) || name;
    };
    // What that name leaves of the TITLE SimpleTag, for the line that writes it: whether the tag's text is joined into it, and the roles only the tag gives
    // that it lacks (their dispositionTypes tags), lost with the tag's text - none where no Name sits beside such a tag.
    const titleTagFate = (s) => {
        const named = trackNameBesideTitleTag(s);
        if (!named) return { joined: false, lost: [] };
        const tag = tagForms(titleTagText(s))[0];
        const lost = rolesNamed(tag, codecTypeOf(s)).filter((k) => !rolesNamed(named, codecTypeOf(s)).includes(k));
        return { joined: named !== mediaInfoOwnTitleParts(s).join(' / ').trim(), lost: [...new Set(lost.map((k) => dispositionTypes[k].tag || k))] };
    };
    // -=-=-= titleOutsideHandler / titleBesideHandler / boxNamesNothing / mediaTitleFor  [all five] =-=-=-
    // The track's own title: the title tag (on matroska beside a TITLE SimpleTag, the track's one name: trackNameBesideTitleTag), else the Title less the
    // handler's echo, even one repeating the handler (sub_worker's duplicate fold reads it so).
    const titleOutsideHandler = (s) => {
        const ownTagTitle = nameTextOf(getTagCI(s?.tags, 'title'));
        if (ownTagTitle) return trackNameBesideTitleTag(s) || ownTagTitle;
        const raw = mediaInfoText(mediaInfoFor(s)?.Title);
        if (!getTagCI(s?.tags, 'handler_name') || !nameTextOf(raw)) return nameTextOf(edgeless(raw.split(' / ')).join(' / '));
        return mediaInfoOwnTitleParts(s).join(' / ').trim();
    };
    // The title OTHER than the handler, for the callers that need that: the name carry beside a handler it keeps, handlerOnlyDisp's default, the reconcile log,
    // sub_worker's duplicate fold, audio_clean's channel-label base. It is '' when the title IS the named handler: a title tag equal to it as much as the same
    // name in both mp4 boxes, the box holding it as escMeta writes it included - the carry writes that form beside a handler holding 'Director "Cut"
    // Commentary', and read as another title it moved into the handler and cost clean_and_remux a second pass. The handler is read through getTagCI (matroska
    // stores the key uppercase) as the name it holds (handlerTextOf).
    const titleBesideHandler = (s) => {
        const handler = getTagCI(s?.tags, 'handler_name') || '';
        const name = handlerTextOf(handler);
        const title = titleOutsideHandler(s);
        if (nameTextOf(getTagCI(s?.tags, 'title'))) return title === name && !isGenericHandler(name) ? '' : title;
        return title && name && (handlerEchoes(s, handler).includes(title) || (escMeta(name) === title && !isGenericHandler(name))) ? '' : title;
    };
    // A title box that names no track: boilerplate by a tool's own pattern, the writers' spaced '... Handler' spellings among them, or a one-word
    // '...Handler' (ffmpeg's SoundHandler; measured: 'Core Media Audio' and 'Apple Sound Media Handler' beside 'SoundHandler' each became an mkv
    // conversion's title), that gives a track of its type no role. Beside a boilerplate handler the box is the one place its role words live, so
    // 'Apple Closed Caption Media Handler' stays a subtitle's title: read as nothing, an mkv conversion dropped the SDH role Expected results promised,
    // and an extract named the sidecar with neither. A spaced name only the '... Handler' catch-all reads as boilerplate is a name there ('The Dog
    // Handler' beside Apple's 'Core Media Audio' handler).
    const boxNamesNothing = (t, type) => {
        const x = nameTextOf(t);
        return isGenericHandler(x) && !rolesNamed(x, type).length
            && !(/\s/.test(x) && !HDLR_TYPE_FOURCCS.has(x) && GENERIC_HANDLER_RES.slice(1).every((re) => !re.test(x)));
    };
    // A stream's title: ffprobe's title tag, else mediaInfo's Title outside the handler's echo (titleBesideHandler - on mp4 the udta/name box,
    // which ffprobe shows only as a `name` tag that nothing here reads), else a NAMED handler (isGenericHandler). A real title outranks the
    // handler, so a GPAC release name in the handler never displaces "Main Feature"; the handler is the title only when nothing else names the
    // track, or when, with no title tag, the box beside it reads as boilerplate (measured: 'Core Media Audio' beside 'Deutsch Kommentar'
    // became an mkv conversion's title and the handler was wiped, its name gone). Beside a boilerplate handler such a box is no name either
    // where a tool wrote it (boxNamesNothing); a name it merely reads as stays. On matroska ffmpeg keeps an mp4 handler only as a HANDLER_NAME
    // tag (mediaInfo shows it as the Title, mkvmerge as no track name), so this makes an mp4 -> mkv remux carry the name as a real title.
    const mediaTitleFor = (s) => {
        const beside = titleBesideHandler(s);
        const name = handlerTextOf(getTagCI(s?.tags, 'handler_name'));
        const named = isGenericHandler(name) ? '' : name;
        if (!beside || !isGenericHandler(beside) || nameTextOf(getTagCI(s?.tags, 'title'))) return beside || named;
        return named || (boxNamesNothing(beside, codecTypeOf(s)) ? '' : beside);
    };
    // -=-=-= MOV_HANDLER_MAX_BYTES / movHandlerGrows / cutName / movNameCut / handlerNameFor  [all five] =-=-=-
    // mov stores the handler as a Pascal string, and ffmpeg's reader compares its length byte as a plain char (mov.c mov_read_hdlr), signed on x86 and Apple
    // arm64: from 128 bytes up it reads the length byte back as part of the name (measured on jellyfin-ffmpeg 8.1.2, Mac arm64), so such a name grows by a byte
    // on every remux, and from 256 the length wraps. 127 is the bound every node shares, so a mov handler is cut there (movNameCut) and the full title goes
    // into udta/name beside it when that box takes it (titleBoxTakes). mp4, m4v and m4a write a C string, which has no such limit.
    const MOV_HANDLER_MAX_BYTES = 127;
    // A handler past that bound on a .mov output, counted as stored: a length byte (movLengthBytes) is one byte, not the three of the U+FFFD ffprobe prints.
    const movHandlerGrows = (handler, container) => {
        const h = String(handler || '');
        const lengthBytes = movLengthBytes(h);
        return String(container || '').toLowerCase() === 'mov' && lengthBytes + Buffer.byteLength(h.slice(lengthBytes), 'utf8') > MOV_HANDLER_MAX_BYTES;
    };
    // The role-keeping cut of a name `t` to `max` bytes: whole words - as much of the start as fits, then the first phrase of each role the full name gives,
    // units dropped from the middle with nothing put in their place - giving the classifiers exactly the full name's roles, never fewer and never more (short
    // of the limits at its end). A cut is the name's own characters, so an ASCII name's cut is ASCII. A cut that reads as boilerplate ('... Dog Handler') is
    // cut further back, since a name read as boilerplate is no name to move and the old handler would go on growing; a name that reads as boilerplate whole is
    // '' (the muxer's default). `size` measures every length: a name's UTF-8 bytes, or for sub_worker's sidecar title the bytes its percent-encoding spends in
    // the filename (encodeTitleCapped), so the 255-byte name cap keeps the same role words. `generic` is the test a cut must fail: isGenericHandler for a
    // handler. A sidecar title is never a handler ('... the Dog Handler' is still the track's name), so encodeTitleCapped passes its own token test, or none.
    const cutName = (t, max, size = (x) => Buffer.byteLength(x, 'utf8'), generic = isGenericHandler) => {
        const fits = (x) => size(x) <= max;
        if (fits(t) || generic(t)) return generic(t) ? '' : t;
        // An index walk, for the reason nameTextOf is one: keepRoles' candidates keep whole units of any length (measured: 526 s for one 60,000-character
        // .mov name stripped by /[...]+$/).
        const UNTRAIL_CHAR = /[\s\-–—/:,;.]/;
        const untrail = (x) => { let b = x.length; while (b > 0 && UNTRAIL_CHAR.test(x[b - 1])) b -= 1; return x.slice(0, b); };
        // The roles a name gives each classifier, read both as written and as NFC (rolesNamed folds to NFC; handlerOnlyDisp and clean_and_remux's cleared-role
        // test read the case-folded text as written). Every candidate passes reads(): it fits, it reads as a name, and it gives exactly the full name's roles -
        // or, for the plain cut the limits leave (`lose`), a subset of them, never one the name lacks. The roles are the cut's alone: the next pass reads it
        // beside the full name (roleFieldsLower: the handler and the title box are two fields), never joined to it. reads() leaves out the busy-title test and
        // the channel label: holding either would send most long names without a role to the muxer's default (measured: 5,728 busy flips and 44 channel-label
        // flips in 20,000 generated names). A cut that drops periods or a channel label matters only where the cut is the track's only name, a non-ASCII .mov
        // name, and tag_title rewrites that one keeping its roles (clean_and_remux's busyFallback takes a handler that is a title's own cut for that title).
        const rolesOf = (x) => [x, x.normalize('NFC')].map((y) => Object.keys(dispositionTypes)
            .filter((k) => k !== 'default' && matchesKeyword(y.toLowerCase(), dispositionTypes[k].keywords)));
        const full = rolesOf(t);
        const reads = (x, lose) => !!x && fits(x) && !generic(x)
            && rolesOf(x).every((r, i) => (lose ? r.every((k) => full[i].includes(k)) : r.join() === full[i].join()));
        const words = [...t.matchAll(/\S+/g)];
        // The units the cut keeps or drops, each [start, end) in t and the word it lies in: whole words, and the parts between '.', '_' and '-' of a word too
        // long to keep or named in `split`. A word with no space in it (a release name, 'Film.2020.1080p...Commentaire') is kept whole while it can be.
        const unitsOf = (split) => words.flatMap((w, k) => (fits(w[0]) && !split.has(k) ? [[w.index, w.index + w[0].length, k]]
            : [...w[0].matchAll(/[^._-]+/g)].map((p) => [w.index + p.index, w.index + p.index + p[0].length, k])));
        // The one bracket rule, matched by type with a stack: `pairs` holds each [opener, closer] that pair, `lone` every bracket nothing pairs - a closer
        // that does not match the opener on top or comes with none open, and an opener left open. The role-phrase grouping reads the pairs and a cut's edge
        // cleanup the lone ones, so the two always agree on what is paired.
        const bracketScan = (s) => {
            const pairs = []; const lone = new Set(); const open = [];
            for (let i = 0; i < s.length; i += 1) {
                const kind = '([{)]}'.indexOf(s[i]);
                if (kind >= 0 && kind < 3) open.push(i);
                else if (kind >= 3 && open.length && s[open[open.length - 1]] === '([{'[kind - 3]) pairs.push([open.pop(), i]);
                else if (kind >= 3) lone.add(i);
            }
            open.forEach((i) => lone.add(i));
            return { pairs, lone };
        };
        let cut = '';
        for (const ch of t) { if (!fits(cut + ch)) break; cut += ch; }
        const within = (spans) => spans.filter(([, b]) => b <= cut.length).length;
        const base = unitsOf(new Set());
        const plain = untrail(within(base) ? t.slice(0, base[within(base) - 1][1]) : cut);
        if (reads(plain)) return plain;
        // Each role's first phrase over `spans`, each unit kept after its `seps`, as NFC and as written: in `grouped` with the bracket group around it when the
        // whole group fits, in `bare` alone. Both forms, as a keyword stored decomposed reads only as NFC: where a precomposed copy came later, the first
        // phrase alone read one role fewer as written, every candidate failed and the plain cut lost a role ('... forc' + U+0301 + ' then ... Hard of Hearing
        // ... Forced' lost /sdh; measured).
        const rolePhraseUnits = (spans, seps) => {
            const grouped = new Set(); const bare = new Set();
            for (const [r, form] of [[1, (x) => x.normalize('NFC')], [0, (x) => x]]) {
                // Each unit in this form, lowercased, and where it starts in their join, which the role keywords and the bracket pairs are found in.
                const lower = spans.map(([a, b]) => form(t.slice(a, b)).toLowerCase());
                const at = []; let joined = '';
                lower.forEach((w, i) => { joined += seps[i]; at.push(joined.length); joined += w; });
                const { pairs } = bracketScan(joined);
                const over = (a, b) => spans.map((_, i) => i).filter((i) => at[i] < b && at[i] + lower[i].length > a);
                for (const k of full[r]) {
                    const m = keywordRegex(dispositionTypes[k].keywords).exec(joined);
                    if (!m) continue;
                    const phrase = over(m.index, m.index + m[0].length);
                    const group = pairs.filter(([o, c]) => o < m.index && c >= m.index + m[0].length).reduce((g, p) => (g && g[0] > p[0] ? g : p), null);
                    const whole = group ? over(group[0], group[1] + 1) : [];
                    phrase.forEach((i) => bare.add(i));
                    (whole.length && fits(t.slice(spans[whole[0]][0], spans[whole[whole.length - 1]][1])) ? whole : phrase).forEach((i) => grouped.add(i));
                }
            }
            return { grouped, bare };
        };
        const EDGE_PUNCT = /[^\p{L}\p{N}()[\]{}]/u;
        // The role-keeping cut over `spans`, or '' when none reads as the name does within the bytes; `held` gets the words its role phrases lie in.
        const keepRoles = (spans, held) => {
            // The text each unit is kept after: a space after a word, its own separator after a part.
            const seps = spans.map(([a], i) => (i ? t.slice(spans[i - 1][1], a) : '')).map((g) => (/\s/.test(g) ? ' ' : g));
            const { grouped, bare } = rolePhraseUnits(spans, seps);
            bare.forEach((i) => held.add(spans[i][2]));
            // The head (as much of the start as fits) and the kept units after it; a bracket at the edge of a run of kept units, or behind the punctuation that
            // ends or starts one, that nothing in the name pairs with is dropped - a separating unit (sep, below) counts as a run of its own.
            const nameOf = (keep, h, sep = -1) => {
                let name = untrail(t.slice(0, h ? spans[h - 1][1] : 0));
                const edges = new Set(); let last = h - 1;
                const end = (j) => { for (edges.add(j); j > 0 && EDGE_PUNCT.test(name[j]);) edges.add(j -= 1); };
                const start = (j) => { for (edges.add(j); j < name.length - 1 && EDGE_PUNCT.test(name[j]);) edges.add(j += 1); };
                for (const i of [...keep].filter((x) => x >= h).sort((x, y) => x - y)) {
                    const fresh = i !== last + 1 || !name || i === sep || last === sep;
                    if (fresh && last >= h) end(name.length - 1);
                    if (name) name += seps[i];
                    const from = name.length;
                    name += t.slice(spans[i][0], spans[i][1]);
                    if (fresh) start(from);
                    last = i;
                }
                if (last >= h) end(name.length - 1);
                const { lone } = bracketScan(name);
                return untrail(name.split('').filter((_, i) => !(edges.has(i) && lone.has(i))).join(''));
            };
            // As much of the start as fits first, a shorter head next. Joining two kept words across dropped ones can spell another role's keyword ('... new
            // Audio' + '(Described as the Latin American dub)' reads 'audio described', and audio_clean then deleted the dub as audio description), so when
            // every such cut does, each is tried again with one dropped unit between two kept runs (or the head and the first) kept as well, which separates
            // that junction - each distinct unit that fits, left to right.
            const keeps = grouped.size === bare.size ? [grouped] : [grouped, bare];
            for (const keep of keeps) {
                for (let h = within(spans); h >= 0; h -= 1) if (reads(nameOf(keep, h))) return nameOf(keep, h);
            }
            for (const keep of keeps) {
                for (let h = within(spans); h >= 0; h -= 1) {
                    const kept = [...keep].filter((x) => x >= h).sort((x, y) => x - y);
                    const room = max - size(nameOf(keep, h));
                    for (let j = 0; j < kept.length; j += 1) {
                        const tried = new Set();
                        for (let d = (j ? kept[j - 1] : h - 1) + 1; d < kept[j]; d += 1) {
                            const unit = t.slice(spans[d][0], spans[d][1]);
                            if (size(unit) >= room || tried.has(unit)) continue;
                            tried.add(unit);
                            const name = nameOf(new Set([...keep, d]), h, d);
                            if (reads(name)) return name;
                        }
                    }
                }
            }
            return '';
        };
        // A word that holds a role phrase but does not fit whole beside the others is cut at its '.', '_' and '-', the longest such word first, until a cut
        // reads as the name does.
        const held = new Set();
        let name = keepRoles(base, held);
        const split = new Set();
        for (const k of [...held].filter((x) => fits(words[x][0]) && /[._-]/.test(words[x][0]))
            .sort((x, y) => size(words[y][0]) - size(words[x][0]))) {
            if (name) break;
            split.add(k);
            name = keepRoles(unitsOf(split), new Set());
        }
        if (name) return name;
        // The limits, where no candidate reads as the name does: (1) the smallest pieces holding its role words (split at spaces and at '.', '_' and '-')
        // together pass `max`, or (2) every candidate that keeps them and fits reads as boilerplate or joins two kept pieces into another role's keyword. Then
        // it is the plain cut - the whole units that fit, or the first `max` bytes at a UTF-8 boundary when the first unit alone passes them - which may lose a
        // role but never gains one: cut at a UTF-8 boundary it can end on a keyword its word only starts ('...+commentaryxyz' cut after 'commentary'), so it
        // steps back a character at a time until it reads none the name lacks. (3) It is '' (the muxer's default) when that plain cut reads as boilerplate.
        let last = plain;
        while (last && !generic(last) && !reads(last, true)) last = untrail([...last].slice(0, -1).join(''));
        return reads(last, true) ? last : '';
    };
    // Each name is cut once a run: the carry asks for the same cut from its arguments, its log and its view, and the separating-unit search is linear in the
    // dropped units (a crafted 289 KB title of 20,000 of them that all spell a keyword at the junction: 0.37 s, measured on an M-series Mac).
    const movNameCuts = new Map();
    const movNameCut = (t, max) => {
        const key = `${max}\n${t}`;
        if (!movNameCuts.has(key)) movNameCuts.set(key, cutName(t, max));
        return movNameCuts.get(key);
    };
    // The handler_name an mp4-family output carries for a track titled `title`, or '' for the muxer's per-type default. Every title a plugin writes there goes
    // into the handler as well, or the next remux by any plugin drops it (HDLR_TYPE_FOURCCS) - unless the name READS as boilerplate, which the next pass would
    // erase: such a name is kept as the title alone. On .mov it is cut to MOV_HANDLER_MAX_BYTES, and audio_clean's downmix suffix (' -> 2.0') is kept whole
    // after the rest cut to the bytes left, so a downmix never shares its source's cut.
    const handlerNameFor = (title, container) => {
        const t = nameTextOf(title);
        if (String(container || '').toLowerCase() !== 'mov') return isGenericHandler(t) ? '' : t;
        const tail = Buffer.byteLength(t, 'utf8') > MOV_HANDLER_MAX_BYTES && / -> \d+(?:\.\d+)+$/.exec(t);
        const base = tail ? movNameCut(nameTextOf(t.slice(0, tail.index)), MOV_HANDLER_MAX_BYTES - Buffer.byteLength(tail[0], 'utf8')) : '';
        return base ? `${base}${tail[0]}` : movNameCut(t, MOV_HANDLER_MAX_BYTES);
    };
    // -=-=-= titleBoxTakes  [all five] =-=-=-
    // Whether a name may go into an mp4-family track's udta/name box. ffmpeg writes it as raw UTF-8 and AVFoundation (QuickTime, the Apple TV app, iOS) reads a
    // .mov one as MacRoman, so a non-ASCII name there is garbled in Apple players, not in VLC (measured). On .mov only an ASCII name goes in; a non-ASCII one
    // lives in the handler alone (handlerNameFor), which Apple does not show, unless its cut there is ASCII and goes in both. AVFoundation ignores the box on
    // .mp4.
    const titleBoxTakes = (title, container) => String(container || '').toLowerCase() !== 'mov' || /^[\x00-\x7f]*$/.test(String(title || ''));
    // -=-=-= logShown / quotedName  [all five] =-=-=-
    // A name as stored, each control byte spelled out ('\t', '\x1b'): logSafe prints a space, so 'Tab<TAB>Name' (written 'Tab Name') would look unchanged.
    const logShown = (t) => logSafe(String(t ?? '').replace(/[\x00-\x1f\x7f]/g, (c) => ({ '\t': '\\t', '\n': '\\n', '\r': '\\r' }[c]
        || `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`)));
    // A track name as a log line quotes it. escMeta rewrites a double quote, a backslash, a control character and '<io>' on the way into the command (Tdarr's
    // tokenizer cannot carry them), so a name it alters is given in the form the file will hold as well, or the line names a title the output never has.
    const quotedName = (t) => (escMeta(t) === t ? `"${logSafe(t)}"` : `"${logShown(t)}" (written as "${logSafe(escMeta(t))}")`);
    // -=-=-= titleTagLine  [all five] =-=-=-
    // The line a write of a track's one name (trackNameBesideTitleTag) as its title logs, by what that leaves of the TITLE SimpleTag (titleTagFate).
    const titleTagLine = (s) => {
        const { joined, lost } = titleTagFate(s);
        const named = quotedName(trackNameBesideTitleTag(s)); const tag = `the TITLE tag "${logShown(titleTagText(s))}"`;
        if (joined) return `☐${streamTag(s.index)} Writing ${named} as the title - the track name joined with ${tag} beside it, since ffmpeg keeps`
            + ' one title\n';
        return `☒${streamTag(s.index)} Writing the track name ${named} as the title, so ${tag} beside it is dropped`
            + `${lost.length ? ` with its ${lost.join(' and ')} role${lost.length > 1 ? 's' : ''} - no join of the two reads both their roles`
                : ' - ffmpeg keeps one title, and players show the name'}\n`;
    };
    // -=-=-= trackNamesUnreadLine  [all five] =-=-=-
    // Tdarr's mediainfo.js lists only the General track for a Matroska file whose Tracks element sits after its clusters (mkvpropedit moves it there when an
    // edit does not fit), so a Name beside a TITLE SimpleTag in its place, which only mediaInfo shows, is unseen: the track reads as the tag (measured: a
    // 'Director Commentary' Name beside TITLE 'English' read as plain English audio) and a remux writes the tag over the Name. Nothing here can recover it.
    const trackNamesUnreadLine = (streams) => {
        const tracks = file?.mediaInfo?.track || [];
        if (!tracks.length || tracks.some((t) => t['@type'] !== 'General') || !streams.some((x) => titleTagInNamePlace(x) && titleTagKey(x) !== 'title')) {
            return '';
        }
        return '☒mediaInfo lists no tracks in this Matroska file (its Tracks element sits after the clusters), so a track name beside a TITLE tag cannot be'
            + ' read and a remux writes the tag over it - a plain mkvmerge remux moves the Tracks element back to the front\n';
    };
    // -=-=-= handlerFor / mp4NameCarry  [all five] =-=-=-
    // The handler a write of `title` leaves on s (null: s's own, untouched), for every carrier's name carry, sub_worker's duplicate fold, and audio_clean's
    // track writes (appendTrack, replaceDownmix) and their read-back (titledAs). A handler is left as it is when it carries a role word the title lacks: only
    // clean_and_remux moves such a role before it replaces a handler - into a flag, or into the title where the container stores no flag for it - so a write
    // through here keeps the handler that holds it. The exception is a .mov handler over 127 bytes, which no remux keeps (movHandlerGrows; measured: its
    // growing echo named a new sidecar on every sub_worker pass), so it is cut like any long mov name, its roles kept (handlerNameFor), and written as the
    // muxer's default when no cut of it reads as a name.
    const handlerFor = (s, title, container) => {
        const handler = getTagCI(s?.tags, 'handler_name');
        const want = handlerNameFor(title, container);
        const type = codecTypeOf(s);
        const grows = movHandlerGrows(handler, container);
        if ((want || !grows) && rolesNamed(handlerTextOf(handler), type).every((k) => rolesNamed(want, type).includes(k))) return want;
        return grows ? handlerNameFor(handlerTextOf(handler), container) : null;
    };
    // A remux of an mp4-family file keeps each track's handler and drops its udta/name title - which VLC, QuickTime on mov and mediaInfo read, and which can
    // hold the track's only role word. So a plugin that remuxes one for its own reasons restates each named track's title (mediaTitleFor) on that remux, and
    // moves it into the handler unless the handler already says it (handlerFor; with no title, a growing .mov handler gets the default); it never remuxes for
    // this alone.
    const mp4NameCarry = (s, typeLetter, idx, container) => {
        // On a matroska output, a track named beside a TITLE SimpleTag in its place (trackNameBesideTitleTag, titleTagInNamePlace): ffmpeg reads the tag in
        // the Name's place and writes it as the Name on every remux, and keeps no TITLE tag beside a Name - so the track's one name is restated, and
        // titleTagLine says what it leaves of the tag. A 'TITLE-<lang>' beside the Name rides the remux as it is.
        const named = isMatroskaFamily(container) && titleTagInNamePlace(s) ? trackNameBesideTitleTag(s) : '';
        if (named) {
            return { s, title: named, move: null, said: escMeta(named), fate: 'tag', why: '', cut: false,
                args: ` -metadata:s:${typeLetter}:${idx} "title=${escMeta(named)}"` };
        }
        if (!isMp4Family(container)) return null;
        // A title box that reads as boilerplate names no track (mediaTitleFor), but the remux drops it, so it is restated as it is.
        const title = mediaTitleFor(s) || titleBesideHandler(s);
        const handler = String(getTagCI(s.tags, 'handler_name') || '');
        const grows = movHandlerGrows(handler, container);
        const next = title ? handlerFor(s, title, container) : (grows ? '' : null);
        // A handler already holding the name as escMeta writes it is left alone: rewritten, it changed no byte and claimed a move (measured).
        const move = next === null || next === handler || (next && escMeta(next) === handler) || (!next && !grows) ? null : next;   // '' is the muxer's default
        const beside = move === null && !!titleBesideHandler(s);
        // The name goes into the title box as well, in escMeta's form (a double quote, a backslash, a control character and '<io>' rewritten): whole
        // wherever the box takes it, else the .mov cut where the box takes that (titleBoxTakes). So no pass that moves a name leaves the box without it
        // (measured: 'Descriptive<TAB>Audio' moved into the handler left both Apple boxes empty until the next remux), a name the handler already holds
        // keeps the box it had (measured: 'Director "Cut" Commentary' in both boxes lost it to every carrier's remux), and a long ASCII .mov name stays
        // whole there beside its cut (measured: with a tab in it the box got the cut). A name stays out of the box only where titleBoxTakes refuses every
        // form: a non-ASCII .mov name whose cut is not ASCII. ffprobe reads a title box back only as a `name` tag, which nothing here reads, so mediaInfo's
        // Title is a title-box name's only reading, and a line break in it comes back as ' / ' (mediaInfoFill): the carry restates 'Audio / Description'
        // for a stored 'Audio<LF>Description', a stated residual. A handler's line break, which ffprobe shows, is written as escMeta writes it, a space.
        const said = [title, move].map((x) => escMeta(x || '')).find((x) => x && titleBoxTakes(x, container)) || '';
        // Beside a handler the carry keeps, the title box is a name's only place (fate): one escMeta alters is restated in escMeta's form, and one the .mov box
        // refuses is lost - each logged with the reason the handler stays (why: a role the name does not give, a name that reads as boilerplate, or a handler
        // that already holds it), and read back as the next pass reads it (mp4NameCarryView, track title carry; measured: 'Descriptive<TAB>Audio' beside a
        // 'Commentary' handler was dropped by every carrier's remux, and Expected results still promised its /description).
        const fate = beside && said !== title ? (said ? 'restated' : 'lost') : '';
        const why = next === null ? 'role' : (next ? 'held' : 'boilerplate');   // why a handler the carry keeps stays
        if (!said && move === null && !fate) return null;
        const args = (said ? ` -metadata:s:${typeLetter}:${idx} "title=${escMeta(said)}"` : '')
            + (move === null ? '' : ` -metadata:s:${typeLetter}:${idx} "handler_name=${escMeta(move)}"`);
        return { s, title, move, said, fate, why, cut: !!move && move !== title, args };
    };
    // ===== END SHARED: track title =====
    // ===== SHARED [audio_clean, stream_ordering, sub_worker, video_clean]: track title carry =====
    // -=-=-= readBackFieldsOf  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // roleFieldsLower's fields for s as the next pass reads them once a remux leaves `handler` in its handler and `title` ('' for none) as its title: a
    // stand-in's readBackRoleFields, built by the same roleFieldsOf, so its Expected results line and the next pass's Input agree. On an mp4-family output
    // ffprobe shows the handler and mediaInfo the title box after the handler's echo, which roleFieldsLower leaves out, so the box is one field of its own,
    // read whole (a ' / ' or line break in it is the name's); on matroska the title is ffprobe's own field. s's two descriptions are kept.
    const readBackFieldsOf = (s, handler, title, container) => roleFieldsOf([nameTextOf(handler), title, getTagCI(s?.tags, 'description'),
        mediaInfoText(getTagCI(mediaInfoFor(s)?.extra, 'description'))]);
    // -=-=-= mp4NameCarries / mp4NameCarryArgs / keptWhy / mp4NameCarryLog / mp4NameCarryView  [audio_clean, stream_ordering, sub_worker, video_clean] =-=-=-
    // The name carry (mp4NameCarry) over a whole output, for a plugin that remuxes for its own reasons (clean_and_remux runs it per stream). `kept` is the
    // output in order (the list mp4TimecodeArgs reads), and `skip` holds the source indices whose title this run writes itself, so no stream gets two.
    const mp4NameCarries = (container, kept, skip) => {
        const n = { v: 0, a: 0, s: 0 };
        return kept.map((s) => {
            const t = { video: 'v', audio: 'a', subtitle: 's' }[codecTypeOf(s)];
            if (!t) return null;
            const idx = n[t]++;
            return skip.has(s.index) ? null : mp4NameCarry(s, t, idx, container);
        }).filter(Boolean);
    };
    const mp4NameCarryArgs = (container, kept, skip = new Set()) => mp4NameCarries(container, kept, skip).map((c) => c.args).join('');
    // Why the handler beside a name the carry restates or drops stays (mp4NameCarry's why), as the line about that name says it.
    const keptWhy = (c) => {
        const h = handlerTextOf(getTagCI(c.s.tags, 'handler_name'));
        const why = { role: 'for a role the name does not give', boilerplate: '- a name that reads as boilerplate is not moved into it' }[c.why];
        const name = [nameTextOf(c.title), escMeta(nameTextOf(c.title))].includes(h);
        return `keeps ${quotedName(h)} ${why || `- it already holds ${name ? 'the name' : 'its cut'}`}`;
    };
    const mp4NameCarryLog = (container, kept, skip = new Set()) => mp4NameCarries(container, kept, skip).filter((c) => c.move !== null || c.fate)
        .map((c) => (c.fate === 'tag' ? titleTagLine(c.s)
            : c.fate ? `${c.fate === 'lost' ? '☒' : '☐'}${streamTag(c.s.index)} ${c.fate === 'lost' ? 'Dropping' : 'Writing'} the track name `
            + `${c.fate === 'lost' ? `"${logShown(c.title)}" - mov takes a non-ASCII name only in the handler` : `${quotedName(c.title)} into the title box`}`
            + `, and the handler ${keptWhy(c)}\n`
            : c.move ? `☐${streamTag(c.s.index)} Writing the track name ${quotedName(c.move)} into handler_name`
            + `${c.cut ? ' (cut to the 127 bytes mov holds)' : ''} - the only place an mp4 or mov remux keeps it\n`
            : `☐${streamTag(c.s.index)} Writing the muxer's default into handler_name - mov keeps no handler over 127 bytes, and no cut of this one reads`
            + ' as a track name\n')).join('');
    // Each carried stream as the next pass reads it back, for the carrier's Expected results line (fields by readBackFieldsOf): a moved track as the handler it
    // gets and the title restated beside it, if any (a name with no title box beside it as the form the handler holds - escMeta's, or a mov name's 127-byte
    // cut, which keeps its role words); a kept handler beside a title box the carry rewrites (fate) as that handler and the escMeta form restated, or the
    // handler alone where the name is lost; an untouched handler beside a title restated as it is, as it was. Its title is the box's name, else the handler's -
    // none for a kept handler that reads as boilerplate, which names nothing (measured: a lost non-ASCII .mov name beside 'SubtitleHandler' spelled the sidecar
    // 'g.s2.SubtitleHandler.eng.srt'); a matroska track beside a TITLE SimpleTag as its one name (trackNameBesideTitleTag). Keyed by source index, so it
    // still finds a stream readBackDispositions has copied.
    const mp4NameCarryView = (container, kept, skip = new Set()) => {
        const moved = new Map(mp4NameCarries(container, kept, skip).filter((c) => c.move !== null || c.fate).map((c) => [c.s.index, c]));
        return (s) => {
            const c = moved.get(s.index);
            if (!c) return s;
            const handler = c.move === null ? String(getTagCI(s.tags, 'handler_name') || '') : escMeta(c.move);
            const name = c.move === null ? handlerTextOf(handler) : handler;
            return { ...s, tags: { ...(s.tags || {}), title: c.said || (isGenericHandler(name) ? '' : name), handler_name: handler },
                readBackRoleFields: readBackFieldsOf(s, name, c.said, container) };
        };
    };
    // ===== END SHARED: track title carry =====
    // ===== SHARED [audio_clean, sub_worker]: track title write =====
    // -=-=-= titleMetaArgs  [audio_clean, sub_worker] =-=-=-
    // The args for a title this plugin writes (as nameTextOf has it), and on an mp4-family output the same text as handler_name (handlerNameFor), the one place
    // an mp4 remux keeps it - or `handler`, the one handlerFor leaves (null: none written, the track keeps its own). The title box gets the title where
    // titleBoxTakes allows, else the handler written beside it when the box takes that: on .mov a non-ASCII title lives in the handler alone, and a cut of it
    // that is ASCII in both boxes, as the name carry leaves it.
    const titleMetaArgs = (typeLetter, idx, title, container, handler = handlerNameFor(title, container)) => {
        const boxed = titleBoxTakes(title, container) ? nameTextOf(title) : (handler && titleBoxTakes(handler, container) ? handler : null);
        return (boxed === null ? '' : ` -metadata:s:${typeLetter}:${idx} "title=${escMeta(boxed)}"`)
            + (isMp4Family(container) && handler !== null ? ` -metadata:s:${typeLetter}:${idx} "handler_name=${escMeta(handler)}"` : '');
    };
    // -=-=-= titleReadBack  [audio_clean, sub_worker] =-=-=-
    // Stream s, its tags holding a title this run writes and the handler_name beside it, as an Expected results line shows the next pass reading it. A title
    // the box refuses (titleBoxTakes: a non-ASCII .mov name) is not in the file, so the track's name is its handler - over 127 bytes, the cut handlerNameFor
    // makes, which keeps its role words - and its role fields are that name's, in the handler and, where the box takes it, the box (readBackFieldsOf, as
    // titleMetaArgs writes it). Any other title reads back as written.
    const titleReadBack = (s, container) => {
        if (titleBoxTakes(s.tags?.title, container)) return s;
        const name = nameTextOf(getTagCI(s.tags, 'handler_name'));
        const boxed = titleBoxTakes(name, container) ? name : '';
        return { ...s, tags: { ...s.tags, title: name }, readBackRoleFields: readBackFieldsOf(s, name, boxed, container) };
    };
    // ===== END SHARED: track title write =====
    // ===== SHARED [clean_and_remux, sub_worker]: sidecar name tokens =====
    // -=-=-= DISPOSITIONS / DISP_ALIAS / DISP_IGNORE / DISP_TOKENS / DISP_AMBIGUOUS_LANG  [clean_and_remux, sub_worker] =-=-=-
    // Dispositions encoded as filename tokens, in fixed order. `ff` is the ffmpeg -disposition name restored on import; `flags` are the ffprobe
    // disposition keys that, when set on the source, emit this token on extract. They differ only for SDH: hearing_impaired and captions are
    // the same closed-captions role, but captions has no Matroska flag and does not survive an mp4->mkv round-trip (the muxer silently drops
    // +captions), so BOTH normalise to the container-portable hearing_impaired - extract emits a single 'sdh' token for either flag and import
    // restores hearing_impaired - on a .webm, which keeps no hearing_impaired flag, the WebVTT captions kind (sub_worker's dispFfOf). The
    // human-readable role also survives in the encoded title. `default` is deliberately NOT tracked: muxers
    // auto-manage it (mp4 forces default on the first subtitle), so it is neither identity-stable nor ours. Nothing in the stack normalises a
    // SUBTITLE default either - stream_ordering's +default/-default pass is audio-only, and only READS the flag for subtitle_first=default_tagged
    // - so whatever a muxer stamped survives untouched. That is deliberate: "no subtitle is default" and "the first forced subtitle is default"
    // are both defensible library policies, and silently clearing a user's forced-subtitle default would change what every player auto-enables.
    const DISPOSITIONS = [
        { token: 'forced',      ff: 'forced',           flags: ['forced'] },
        { token: 'sdh',         ff: 'hearing_impaired', flags: ['hearing_impaired', 'captions'] },
        { token: 'commentary',  ff: 'comment',          flags: ['comment'] },
        { token: 'descriptive', ff: 'descriptions',     flags: ['descriptions'] },
    ];
    // Media-server filename tokens that normalise onto a canonical token above (parse-only; extract never writes them), so a sidecar named by
    // Plex/Jellyfin/Emby - or by hand from their docs - still imports with its role intact instead of being read as the language and skipped:
    // 'cc' and 'hi' are the closed-captions/hearing-impaired spellings of SDH, 'foreign' is Jellyfin's and Emby's spelling of forced.
    const DISP_ALIAS = { cc: 'sdh', hi: 'sdh', foreign: 'forced' };
    // Parse-only tokens recognised so they aren't mis-read as the language, but carrying NO disposition: 'default' is muxer-managed, not a role we track or
    // restore.
    const DISP_IGNORE = new Set(['default']);
    const DISP_TOKENS = new Set([...DISPOSITIONS.map((d) => d.token), ...Object.keys(DISP_ALIAS), ...DISP_IGNORE]);
    // Alias tokens that are ALSO a real ISO 639-1 code, so the right-to-left disposition strip must not swallow the language slot: 'hi' is both the
    // hearing-impaired flag and Hindi. Such a token counts as a disposition only when a real language sits immediately before it (Jellyfin's own rule),
    // so <name>.en.hi.srt is English+SDH while <name>.hi.srt stays a Hindi track. See the guard in parseSidecar's disposition loop.
    const DISP_AMBIGUOUS_LANG = new Set(['hi']);
    // -=-=-= EXTRA_DISPOSITIONS / EXTRA_TOKENS  [clean_and_remux, sub_worker] =-=-=-
    // Flags that must survive the round trip but that NO media server understands as a filename token. Written BEFORE the language: the servers parse
    // right-to-left from the extension, so everything ahead of the language is ignored while the trailing <lang>[.disp] they do read stays as it was - an
    // unknown flag in the trailing run is how a sidecar silently stops being imported at all. Both are raw ffmpeg dispositions, NOT dispositionTypes roles
    // (that table scopes each to audio), yet mkvtoolnix writes either on a subtitle; reading the raw flag is deliberate, so extract -> import returns the
    // stream exactly as found regardless of any title keyword or tagging setting. Container limits, measured on jellyfin-ffmpeg: Matroska keeps both
    // through a -c copy remux; mp4 drops 'original' whatever we do, and cannot tell 'visual_impaired' from 'descriptions' (either reads back as BOTH). The
    // tokens use ffmpeg's own spelling, and an underscore is something a language token can never be (sidecarLangToken restricts to [a-z0-9-]), so
    // 'visual_impaired' cannot collide with a language the way 'hi'/Hindi does.
    const EXTRA_DISPOSITIONS = [
        { token: 'original',        ff: 'original',        flags: ['original'] },
        { token: 'visual_impaired', ff: 'visual_impaired', flags: ['visual_impaired'] },
    ];
    const EXTRA_TOKENS = new Set(EXTRA_DISPOSITIONS.map((d) => d.token));
    // -=-=-= SERVER_FLAG_TOKENS / handlerOnlyDisp / dispTokensOf / extraTokensOf  [clean_and_remux, sub_worker] =-=-=-
    // The only tokens a media server both documents and acts on, and Plex takes just ONE of them - ".forced.sdh" is not a supported combination, it is one
    // or the other. So the trailing run carries a single flag and every other role joins 'original' ahead of the language, where servers do not look and
    // nothing is lost because our own parser reads both regions. forced wins the slot over sdh: it drives AUTOMATIC selection (a forced track that loses
    // its flag stops appearing by itself), whereas an unlabelled SDH track is still listed and selectable, just not marked.
    const SERVER_FLAG_TOKENS = ['forced', 'sdh'];
    // Whether a field a sidecar keeps nothing of - s's handler_name (read as the name it holds, handlerTextOf), a description, ffprobe's or mediaInfo's, or a
    // matroska TITLE SimpleTag other than the track's one name (titleTagText; a 'TITLE-<lang>' on a track with no Name came back a plain track) -
    // names d's role and `title`, the title the sidecar carries, does not: sub_worker's sidecar title, a name in whichever box it sits, and by default - for
    // clean_and_remux's .mks export, which spells no title - the title other than the handler (titleBesideHandler) that the .mks carries. A sidecar keeps no
    // handler or description, so a role only one of them names gets its token, or it is gone after import (measured: an mp4 handler 'SDH', an mkv
    // HANDLER_NAME 'Forced' and an mkv DESCRIPTION 'Commentary' all came back as plain tracks). Judged against the carried title, the spelling
    // does not depend on which box or container holds the name: 'English (SDH)' in an mp4 handler and the same mkv title both give
    // '<video>.s2.English (SDH).eng.srt' (measured: judged against the title beside the handler, the mp4 one got '.sdh' too, and a container conversion then
    // made the next extract write a second sidecar). A role is named by the words of any flag its token stands for, so captions words give sdh too
    // (measured: a real .mov's 'Apple Closed Caption Media Handler' extracted with no token, and the import brought back a plain track).
    const handlerOnlyDisp = (d, s, title = titleBesideHandler(s)) => {
        const keywords = d.flags.flatMap((f) => dispositionTypes[f]?.keywords || []);
        const lost = [handlerTextOf(getTagCI(s.tags, 'handler_name')), getTagCI(s.tags, 'description'),
            mediaInfoText(getTagCI(mediaInfoFor(s)?.extra, 'description')),
            titleTagKey(s) && (!titleTagInNamePlace(s) || trackNameBesideTitleTag(s)) ? titleTagText(s) : ''];
        return lost.some((t) => matchesKeyword(String(t || '').toLowerCase(), keywords)) && !matchesKeyword(String(title || '').toLowerCase(), keywords);
    };
    // The token rule for every sidecar either plugin names: one canonical token per role the stream's real flags carry (sdh covers hearing_impaired OR
    // captions), plus each role onlyDisp (handlerOnlyDisp by default) adds. Names live in titles and flags come from clean_and_remux (the owner's rule): a role
    // a title gives is left to that title, which the name holds (encoded) and the import restores, and clean_and_remux's tag_disposition, when enabled, makes a
    // flag of it on its next pass, after which the sidecar carries the token - so an import adds no flag the track lacked, and a media server sees forced or
    // SDH from a track's name only once tag_disposition is on. sub_worker decides its tokens in sidecarBasename alone: this rule, and the one exception its
    // 255-byte name cap makes.
    const dispTokensOf = (s, onlyDisp = handlerOnlyDisp) => DISPOSITIONS.filter((d) => d.flags.some((f) => s.disposition?.[f] === 1) || onlyDisp(d, s))
        .map((d) => d.token);
    const extraTokensOf = (s) => EXTRA_DISPOSITIONS.filter((d) => d.flags.some((f) => s.disposition?.[f] === 1)).map((d) => d.token);
    // -=-=-= sidecarNameTokens  [clean_and_remux, sub_worker] =-=-=-
    // The language slot and the two disposition runs that surround it, for any sidecar either plugin writes - the part of a sidecar name that BOTH a media
    // server and our own parseSidecar read as authoritative. Shared because the writer and the reader live in different files: clean_and_remux exports the
    // styled .mks bundle and sub_worker imports it. parseSidecar treats a bundle's filename as the disposition authority and writes an explicit
    // `-disposition 0` when the name carries no token, so a vocabulary that drifts on either side silently clears every role the .mks really holds - sdh,
    // commentary, descriptive, original, visual_impaired - on the way back in, and the styled export has already deleted the source stream. Assembly stays
    // local, since only sub_worker writes a title token; the VOCABULARY and the collision escape live here, where both sides read one copy.
    const sidecarNameTokens = (s, onlyDisp) => {
        // lang is the only metadata-derived component read raw (a title is percent-encoded, disp/ext are fixed enums); the shared sidecarLangToken restricts
        // it to the language-code charset - see its definition for why. parseSidecar round-trips it unchanged, a valid code (en/eng/pt-br) already fitting.
        const langRaw = sidecarLangToken(s);
        // A tag that sanitises to a disposition-token word (a crafted tags.language of "forced"/"sdh"/etc.) would be consumed as a trailing disposition by
        // parseSidecar's right-to-left disp strip, nulling or corrupting the reimport - collapse any such collision to 'und' so the fixed language slot can
        // never be shaped like a disposition token. A DISP_AMBIGUOUS_LANG token is exempt because it is also a real language code: the disp strip only reads
        // it as a disposition when a real language sits immediately before it, so a Hindi track keeps 'hi' here rather than losing its language to 'und'.
        // The bundle mark is the third word the slot must never spell: an image-subtitle export carries no mark, so a language of 'styled' after a flag
        // token ('.visual_impaired.styled.mks') read back as a styled bundle and muxed the picture subtitle this pass removed straight back in.
        const lang = ((DISP_TOKENS.has(langRaw) && !DISP_AMBIGUOUS_LANG.has(langRaw)) || EXTRA_TOKENS.has(langRaw) || langRaw === STYLED_BUNDLE.mark)
            ? 'und' : langRaw;
        const roles = dispTokensOf(s, onlyDisp);
        const trailing = SERVER_FLAG_TOKENS.find((t) => roles.includes(t));   // at most one, and only a token every server documents
        // Everything else - a second server flag Plex could not have taken anyway, plus our own roles - rides ahead of the language beside 'original'.
        const extra = extraTokensOf(s).concat(roles.filter((t) => t !== trailing));
        return { lang, pre: extra.length ? `.${extra.join('.')}` : '', disp: trailing ? `.${trailing}` : '' };
    };
    // ===== END SHARED: sidecar name tokens =====
    // #endregion

    // ====== SUBTITLE SIDECAR HELPERS ======
    // Text subtitle codecs we can round-trip, mapped to the sidecar's native extension + ffmpeg encoder. Bitmap
    // codecs (hdmv_pgs_subtitle/dvd_subtitle/dvb_subtitle/xsub) have no text form: never extracted, never removed.
    const TEXT_SUB = {
        subrip:   { ext: 'srt', enc: 'srt' },
        srt:      { ext: 'srt', enc: 'srt' },
        mov_text: { ext: 'srt', enc: 'srt' },
        text:     { ext: 'srt', enc: 'srt' },
        ass:      { ext: 'ass', enc: 'ass' },
        ssa:      { ext: 'ass', enc: 'ass' },
        // Copied, not re-encoded: ffmpeg's decode writes &nbsp; back as a literal \h and drops cue ids, settings and every tag but <b>/<i>/<u> (measured on
        // 7.1.4; 8.1.2 keeps one of those carrying a class as plain styling, where 7.1.4 dropped it).
        webvtt:   { ext: 'vtt', enc: 'copy' },
        // The decodable-to-text formats a sidecar is the only way out for (the shared decodable text subtitle vocabulary). eia_608 alone takes its own
        // encoder; the legacy family carries no overrides, so it takes srt like the canonical rows above. Listed AFTER them so EXT_TO_CODEC still resolves
        // .srt back to subrip.
        ...Object.fromEntries(CC_STREAM_SUBS.map((c) => [c, { ext: 'srt', enc: CC_STREAM_ENCODER }])),
        ...Object.fromEntries(LEGACY_TEXT_SUBS.map((c) => [c, { ext: 'srt', enc: 'srt' }])),
    };
    const isTextSub = (s) => Object.prototype.hasOwnProperty.call(TEXT_SUB, codecNameOf(s));
    // Both directions of the table above, derived from it so a new codec row is ONE edit: the loose-text sidecar extensions extract writes (parseSidecar
    // accepts these plus IMPORT_ONLY_EXTS; a bundle is admitted by STYLED_BUNDLE.ext instead, so 'mks' must never be a TEXT_SUB ext - extract would write
    // one no import could read back), and the reverse ext -> codec name for a sidecar not muxed in yet. Several codecs share an ext, so the reverse keeps
    // the FIRST row declaring it - the canonical spelling ffprobe reports back for a sidecar that row's encoder wrote (subrip for .srt, ass for .ass, webvtt
    // for .vtt). Keep the canonical codec first.
    const TEXT_EXTS = [...new Set(Object.values(TEXT_SUB).map((t) => t.ext))];
    const EXT_TO_CODEC = Object.fromEntries(TEXT_EXTS.map((ext) => [ext, Object.keys(TEXT_SUB).find((c) => TEXT_SUB[c].ext === ext)]));
    // Sidecar extensions import READS beyond the ones extract writes, each mapped to the extension its codec is written as - parseSidecar reports it under
    // that, so everything downstream treats an .ssa exactly as an .ass. The ass demuxer reads an .ssa as codec 'ass' and it copies into the file unchanged:
    // measured on 8.1.2, extracting it back gives the sidecar's own text, so the content identity the skip and the cleanup decide on holds. A SAMI .smi is
    // deliberately NOT here: Matroska cannot store sami (a copy exits 178 on macOS), so it would import only as a lossy conversion whose text never matches the
    // sidecar again - and remove_source would then delete the only original. It is named instead (see NAMED_ONLY_EXTS).
    const IMPORT_ONLY_EXTS = { ssa: 'ass' };
    const IMPORT_EXTS = [...TEXT_EXTS, ...Object.keys(IMPORT_ONLY_EXTS)];
    // Subtitle extensions import never reads but does NAME when one is left beside the video, so a skipped file is not mistaken for an empty folder: .smi
    // (above), and .sub - MicroDVD text and the image half of a VobSub .sub+.idx pair share it, and only the text one could ever be read.
    const NAMED_ONLY_EXTS = ['smi', 'sub'];

    // The RAW ffmpeg disposition flags a stream actually has set, and whether two such sets are the same. One concept and one comparison, because the two
    // places that ask - the duplicate fold's retag decision and the sidecar-metadata retune - must agree or the file never converges: a refinement landing at
    // one site only (folding 'captions' onto 'hearing_impaired' before comparing, say) would have the retune queue a remux on every pass for a pair the fold
    // already considers identical. Optional-chained so a null stream yields an empty set rather than throwing.
    const activeDispositions = (s) => Object.keys(s?.disposition || {}).filter((k) => s.disposition[k] === 1);
    const sameDispositions = (a, b) => a.size === b.size && [...b].every((k) => a.has(k));
    // The flags an mp4-family file stores as one: a subtitle written with either of a pair reads back with both - hearing_impaired with captions,
    // descriptions with visual_impaired - after the write and after a -c copy rewrite; Matroska keeps the other three apart and stores no captions flag
    // (measured on jellyfin 8.1.2, 2026-12-02). The comparison above stays raw: a sidecar name wants the partner its track carries (retuneFor), as the
    // fold's union of same-text tracks already holds both.
    const MP4_PAIRED_FLAGS = [['hearing_impaired', 'captions'], ['descriptions', 'visual_impaired']];

    // One reversible percent-codec behind both filename-ish tokens this plugin writes. A char in the caller's `safe` set passes through; every other char's
    // UTF-8 bytes become uppercase %XX. pctDecode is the exact inverse, and validates the two hex digits so malformed input (a hand-edited or foreign marker)
    // round-trips unchanged rather than decoding to a NUL byte - a mangled name then simply matches no sidecar, which is the safe outcome.
    const pctEncode = (str, safe) => {
        let out = '';
        for (const ch of String(str)) {
            if (safe.test(ch)) { out += ch; continue; }
            for (const b of Buffer.from(ch, 'utf8')) out += `%${b.toString(16).toUpperCase().padStart(2, '0')}`;
        }
        return out;
    };
    const pctDecode = (str) => {
        const s = String(str);
        const bytes = [];
        for (let i = 0; i < s.length; i += 1) {
            if (s[i] === '%' && i + 2 < s.length && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
            else for (const b of Buffer.from(s[i], 'utf8')) bytes.push(b);
        }
        return Buffer.from(bytes).toString('utf8');
    };
    // The safe sets. TITLE_SAFE keeps a title readable in one filesystem-safe, dot-free filename token (safe on Windows, Linux and Mac alike) - the rest (.
    // / \ : * ? " < > | % and non-ASCII) is encoded, the dot because it is the sidecar name's field separator. MARKER_SAFE is stricter: the import marker's
    // VALUE carries sidecar paths, relative to the video's directory, so it must survive escMeta and carry no comma (the list separator). The marker is a
    // GLOBAL tag because only that survives every container (mp4 drops per-stream title/default); what it is for is at the import branch.
    // NEVER_SAFE matches nothing, so pctEncode escapes whatever it is handed - it forces a character out of a spelling that would otherwise be read as a token.
    const TITLE_SAFE = /[A-Za-z0-9 _()',!&+=@#-]/;
    const MARKER_SAFE = /[A-Za-z0-9]/;
    const NEVER_SAFE = /(?!)/;
    const encodeTitle = (t) => pctEncode(t, TITLE_SAFE);
    const encodeMarker = (s) => pctEncode(s, MARKER_SAFE);
    // A marker entry is a sidecar path, then ':' and the first MARKER_SHA_LEN hex of the sha1 of the text it was imported with - ':' never occurs inside an
    // encoded path, since MARKER_SAFE escapes it. The hash is what tells a sidecar REMOVED from the file since its import from one EDITED since
    // (goneSinceImport); an entry without one proves nothing about content and is read as the bare path it is.
    const MARKER_SHA_LEN = 12;
    const MARKER_SHA_RE = new RegExp(`^[0-9a-f]{${MARKER_SHA_LEN}}$`);
    const encodeMarkerEntries = (entries) => entries.map((e) => encodeMarker(e.rel) + (e.sha ? `:${e.sha.slice(0, MARKER_SHA_LEN)}` : '')).join(',');
    const decodeMarkerEntries = (v) => String(v || '').split(',').filter(Boolean).map((x) => {
        const [p, sha] = x.split(':');
        return { rel: pctDecode(p), sha: MARKER_SHA_RE.test(sha || '') ? sha : null };
    });
    // The global tag that lists the sidecars an import muxed in - named once, because a read and a write that drift apart fail silently: the import never
    // recognises its own work again and re-muxes every sidecar on every pass.
    const SUB_MARKER_TAG = 'awk_sub_worker';

    // Recognise a filename token as a real language, so a server-native sidecar can be anchored on it without mis-reading an arbitrary token. The test is
    // purely "does ICU name this string" - it says nothing about our own sidecar-name vocabulary, so a caller that needs that (parseSidecar's disposition
    // strip, where ICU names 'sdh' as Southern Kurdish) must test DISP_TOKENS/EXTRA_TOKENS itself. und and mis have no ICU name and are rejected, so
    // '<video>.und.hi.srt' is not read as an SDH flag on an undetermined track: 'hi' stays the language and the name is refused, its 'und' left over
    // ahead of the language, where a server-native name carries nothing. mul and zxx DO have names and are accepted on purpose - a container can
    // legitimately hold either. NOT interchangeable with the shared knownLangToken, which takes an ALREADY-FOLDED key (so it answers false for a
    // spelled-out 'English', which the Emby paren split and the server-native anchor both depend on here) and accepts und/mis and qaa-qtz because a
    // language INPUT must be able to name them.
    const isRealLanguageToken = (token) => { const k = langKey(token); if (!k) return false; return !!langDisplayName(k); };

    // Plex/Jellyfin/Emby all accept a spelled-out language NAME in a sidecar name (Movie.English.srt), which isRealLanguageToken recognises - but the name
    // itself is not a valid container language tag, so writing it through would stamp "language=English" into the mkv. Fold any non-code token to its code; a
    // token already shaped like a code keeps its region subtag (pt-BR), which is the whole point of keeping the raw token on mkv.
    const LANG_CODE_SHAPE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
    // A region-bearing token is CASED to canonical rather than written as it arrived. Our own extract can only produce a lowercase one - sidecarLangToken
    // lowercases and strips to [a-z0-9-] - while clean_and_remux's tag_language judges a region tag clean only at canonicalRegionTag's fixed point, so
    // writing 'pt-br' costs one whole extra remux per import purely to re-case it to 'pt-BR', and the extract/reimport round trip is not case-identity.
    // Emitting the form that canonicaliser converges on is the same fixed-point rule canonicalAudioTitle follows between audio_clean and clean_and_remux.
    // Guarded by isRealLanguageToken because getCanonicalLocales happily cases a structurally-valid nonsense tag (xx-YY), and wrapped because it throws on
    // malformed input. A BARE code must never reach the result - getCanonicalLocales('eng') is 'en', which would rewrite the language of every ordinary
    // sidecar - and it is held out twice on purpose: the subtag test returns before Intl is called at all (the common path, so no sidecar pays for an Intl
    // call it cannot use), and the result is taken only while it still carries a subtag. Either alone would do; keep both, and do not collapse them into one.
    const canonSidecarRegion = (lang) => {
        if (!lang.includes('-') || !isRealLanguageToken(lang)) return lang;
        try { const c = Intl.getCanonicalLocales(lang)[0] || ''; return c.includes('-') ? c : lang; } catch (e) { return lang; }
    };
    const normSidecarLang = (lang) => (LANG_CODE_SHAPE.test(String(lang)) ? canonSidecarRegion(String(lang)) : to6392T(lang));

    // The ffmpeg -disposition name a filename token restores on import. Import-only, so it stays out of the shared 'sidecar name tokens' section. On a .webm
    // sdh is the WebVTT captions kind: the webm muxer stores a subtitle's captions flag as its codec (D_WEBVTT/CAPTIONS) and keeps it through a further
    // copy, while hearing_impaired reads back 0 (measured on jellyfin 8.1.2) - written so, the role went at every import and the sidecar was kept forever.
    const dispFfOf = (token) => (token === 'sdh' && dstContainer === 'webm' ? 'captions'
        : (DISPOSITIONS.concat(EXTRA_DISPOSITIONS).find((d) => d.token === token) || {}).ff);

    // A title parseSidecar would read as something else. TITLE_SAFE passes letters and '_' straight through, so a title that IS a role or extra token
    // ('forced', 'original') encodes to that exact word and parseSidecar's token strip eats it - losing the title and inventing a flag; and beside a
    // DISP_AMBIGUOUS_LANG language slot, a title that NAMES a language ('English' ahead of 'hi') is the language-then-disposition shape the strip acts on, read
    // as the language plus an SDH flag. Such a title is written with its first character escaped (sidecarBasename), two bytes more.
    const titleIsToken = (t, lang) => DISP_TOKENS.has(t) || EXTRA_TOKENS.has(t) || (DISP_AMBIGUOUS_LANG.has(lang) && isRealLanguageToken(t));
    // The title words of each role: those of every flag its token stands for, so the captions words ('CC', 'Captions') give sdh, as clean_and_remux's
    // remove_sub_sdh reads a title (isSdh). One list per role, so keywordRegex compiles each once.
    const ROLE_TITLE_WORDS = new Map(DISPOSITIONS.concat(EXTRA_DISPOSITIONS).map((d) => [d, d.flags.flatMap((f) => dispositionTypes[f]?.keywords || [])]));
    // Whether a title gives d's role, read as written and as NFC, as the cut reads it (cutName's rolesOf): a keyword stored decomposed reads only as NFC, and
    // read as written alone its role was not seen as cut away, so no token kept it (measured: 'Sous-titres forc' + 'e' + U+0301 + 's' lost /forced). Read
    // by the hearing_impaired words alone, an 'English CC' name gave no sdh role: once remove_sub_sdh=all took its track, it retitled the plain twin moved
    // into its index (or named by a server's Movie.eng.srt) 'English CC', and the same filter took that too, leaving no subtitle of the text (measured).
    const titleGives = (t, d) => [String(t || ''), String(t || '').normalize('NFC')]
        .some((x) => matchesKeyword(x.toLowerCase(), ROLE_TITLE_WORDS.get(d) || []));
    // The words title t gives d's role by, as titleGives reads them, each spelled as the title has it (lowercased where lowercasing moves a character).
    const roleWordsIn = (t, d) => {
        const re = new RegExp(keywordRegex(ROLE_TITLE_WORDS.get(d)).source, 'gu');
        for (const x of [String(t || ''), String(t || '').normalize('NFC')]) {
            const low = x.toLowerCase();
            const found = [...low.matchAll(re)].map((m) => (low.length === x.length ? x.slice(m.index, m.index + m[0].length) : m[0]));
            if (found.length) return found;
        }
        return [];
    };
    // The run of an encoded title token that decodes to characters [a, b) of its title: a literal character, or the %XX bytes of one character.
    const rawSpan = (raw, a, b) => {
        let out = ''; let at = 0;
        for (let i = 0; i < raw.length;) {
            let j = i + 1;
            if (raw[i] === '%' && /^[0-9A-Fa-f]{2}$/.test(raw.slice(i + 1, i + 3))) {
                const lead = parseInt(raw.slice(i + 1, i + 3), 16);
                j = i + 3 * (lead >= 0xf0 ? 4 : lead >= 0xe0 ? 3 : lead >= 0xc0 ? 2 : 1);
            } else if (raw.codePointAt(i) > 0xffff) j = i + 2;
            const len = pctDecode(raw.slice(i, j)).length;
            if (at < b && at + len > a) out += raw.slice(i, j);
            at += len; i = j;
        }
        return out;
    };
    // roleWordsIn of sidecar m's title, each word spelled as m's name spells it: an encoded or escaped title holds no decoded word ('H%C3%B6rgesch%C3%A4digte',
    // '%53DH'), and quoted decoded, the word a rename was to drop was not in the filename to find. A title the name does not spell (an Emby '(...)' one)
    // is quoted as read.
    const roleWordsNamed = (m, d) => {
        const t = String(m.title || ''); const low = t.toLowerCase();
        if (m.rawTitle === undefined || low.length !== t.length || pctDecode(m.rawTitle) !== t) return roleWordsIn(t, d);
        const re = new RegExp(keywordRegex(ROLE_TITLE_WORDS.get(d)).source, 'gu');
        const found = [...low.matchAll(re)].map((x) => rawSpan(m.rawTitle, x.index, x.index + x[0].length));
        return found.length ? found : roleWordsIn(t, d);
    };
    // Keeps the sidecar basename under the filesystem's 255-byte cap. A title whose encoding pushes it over is cut by cutName (track title), the
    // role-keeping cut a .mov handler takes, measured in the bytes its percent-encoding spends in the filename (measured: a cut at the last
    // character that fitted dropped a role only the name gave, and the import brought the track back without it). It is a title's cut, so
    // titleIsToken takes the place of cutName's boilerplate test: a title that reads as a tool's boilerplate ('... the Dog Handler') is cut like any
    // other, never to nothing (measured: the track lost its name and gained a flag), and a cut that would be a bare token ('English ... commentary'
    // cut to 'commentary', which the import read as a flag) keeps one more word - or, where every cut clear of a token loses a role or is nothing,
    // is the token escaped, its two bytes counted. Returns { enc, cut, budget, truncated }: the encoded cut, the cut whose roles sidecarBasename
    // checks, the bytes the title had, and whether it was cut. Each cut is made once a run (sidecarTitleCuts). headTrim spells the previous
    // sub_worker's cut - whole characters off the end of at most 255 - for earlierSidecarNames; lang is the language slot beside the title.
    const sidecarTitleCuts = new Map();
    const encodeTitleCapped = (rawTitle, fixedLen, headTrim = false, lang = '') => {
        const raw = String(rawTitle);
        const enc = encodeTitle(raw);
        const token = (x) => !headTrim && titleIsToken(x, lang);
        const size = (x) => Buffer.byteLength(encodeTitle(x), 'utf8') + (token(x) ? 2 : 0);
        const budget = NAME_BYTE_CAP - fixedLen - (fixedLen ? 1 : 0);
        if ((headTrim ? Buffer.byteLength(enc, 'utf8') : size(raw)) <= budget) return { enc, cut: raw, budget, truncated: false };
        if (headTrim) {
            let r = raw.slice(0, NAME_BYTE_CAP);
            let e = encodeTitle(r);
            while (r.length > 0 && Buffer.byteLength(`${e}${'.'.repeat(fixedLen ? 1 : 0)}`, 'utf8') + fixedLen > NAME_BYTE_CAP) {
                r = r.slice(0, -1); e = encodeTitle(r);
            }
            return { enc: e, cut: r, budget, truncated: true };
        }
        const key = `${budget}\n${DISP_AMBIGUOUS_LANG.has(lang) ? 1 : 0}\n${raw}`;
        if (!sidecarTitleCuts.has(key)) {
            const loses = (x) => DISPOSITIONS.some((d) => titleGives(raw, d) && !titleGives(x, d));
            const cut = cutName(raw, budget, size, token);
            // The plain cut, a token in it escaped, where the cut clear of a token loses a role or is nothing: a role-less title whose every fitting cut is a
            // token kept no name at all (measured: 'original sin of man' in 10 bytes gave no title, where '%6Friginal' fits).
            const bare = loses(cut) || !cut ? cutName(raw, budget, size, () => false) : '';
            sidecarTitleCuts.set(key, bare && (!cut || !loses(bare)) ? bare : cut);
        }
        const cut = sidecarTitleCuts.get(key);
        return { enc: encodeTitle(cut), cut, budget, truncated: true };
    };

    // The sidecar-name extension, and the basename of a library-relative path. Both are read by parseSidecar and again by the unparseable-name
    // warning in the import scan, which must agree with it exactly: a name the warning classifies differently from the parser is either a silent
    // skip or a false complaint. Every rel is built with '/' (scanSidecarDirs joins with it, readSubtitleList folds a typed '\' to it), so the platform's
    // own basename is exact: on Linux and macOS a '\' is an ordinary filename character that extract keeps ('AC\DC Live.s2.eng.srt'), and folding it
    // there cut the name at the backslash, so import never recognised its own sidecar. path.win32 splits on both, so Windows reads the same.
    const SIDECAR_EXT_RE = /\.([A-Za-z0-9]+)$/;
    const relBasename = (rel) => path.basename(rel);

    // sidecarBasename <-> parseSidecar are exact inverses. Name = <videoBase>.s<index>[.<encTitle>][.<role...>].<lang>[.<forced|sdh>].<ext>, the two role runs
    // from sidecarNameTokens. parseSidecar ALSO accepts a server-native name with no s<index> (e.g. <videoBase>.en.forced.srt), anchored on a recognized <lang>
    // token. A styled-subtitle BUNDLE uses the same name with a leading dot and STYLED_BUNDLE.mark before its .mks extension, so media servers skip it (it is
    // an archive, not a subtitle to offer the viewer). The name stays the authority on language/title/disposition for a bundle too - the .mks also carries them
    // internally, but import re-applies the filename's values, so renaming a bundle retunes it exactly like renaming a loose sidecar.
    // sidecarNameWithCut spells the name and returns it with what extract logs of the spelling: { name, truncated: the title written was cut, roleTokens:
    // the role tokens written for roles the cut could not keep, rolesLost: the roles that lost even the token, budget: the bytes the title had before any
    // token took its share, flagsLost: the tokens of the track's own flags (or of a role only its handler or description gives) the name had no room for }.
    const sidecarNameWithCut = (s, bundle, titleOf = sidecarTitleOf, onlyDisp, headTrim = false) => {
        // The stream's title - sidecarTitleOf (a named handler counts); titleOf, onlyDisp and headTrim spell an earlier name (earlierSidecarNames). Only for
        // a real subtitle stream: the caption pseudo-stream shares the VIDEO's index, and a mediaInfo join on it would read the video's title.
        const rawTitle = codecTypeOf(s) === 'subtitle' ? titleOf(s) : (s.tags?.title || '');
        const ext = bundle ? STYLED_BUNDLE.ext : TEXT_SUB[codecNameOf(s)].ext;
        const dot = bundle ? '.' : '';
        const mark = bundle ? `.${STYLED_BUNDLE.mark}` : '';
        // The role tokens, decided here alone: the shared rule (handlerOnlyDisp, sidecar name tokens), plus a token for each role the title gives that its cut
        // under the 255-byte cap could not keep - only where the role words do not fit the bytes a long video name leaves (logged; encodeTitleCapped). Each
        // such token shrinks the title's budget, so the name is spelled again until the cut loses no role, down to no title at all. The language slot and both
        // runs come from the shared sidecarNameTokens, so this plugin and clean_and_remux cannot spell them differently; only the TITLE token is assembled
        // here - sub_worker is the one that writes one.
        const kept = new Set();
        // Where the tokens do not all fit the cap, the most that fit are kept in DISPOSITIONS order and the rest dropped - a flag's token as well as one kept
        // here - and the name spelled afresh without them (logged), never refused while the token-less name fits: the title-less name fits wherever the
        // previous sub_worker wrote one (measured: a 238-byte video name and 'English forced' failed the file for the '.forced' token). Spelled afresh, a cut
        // with more room may give a role's words again, so it takes no token; a dropped role only the title gave is lost unless the final cut gives it, and a
        // dropped flag's - a real flag, or a role only the handler or a description gives - the extract keeps the stream for under remove_source=true.
        const dropped = new Set();
        const order = DISPOSITIONS.concat(EXTRA_DISPOSITIONS);
        const isFlag = (d) => d.flags.some((f) => s.disposition?.[f] === 1) || EXTRA_DISPOSITIONS.includes(d) || handlerOnlyDisp(d, s, rawTitle);
        const roleToken = onlyDisp || ((d, x) => !dropped.has(d.token) && (handlerOnlyDisp(d, x, rawTitle) || kept.has(d.token)));
        let ownBudget = null;
        for (;;) {
            const off = new Set(order.filter((d) => dropped.has(d.token)).flatMap((d) => d.flags));
            const sv = off.size ? { ...s, disposition: Object.fromEntries(Object.entries(s.disposition || {}).map(([k, v]) => [k, off.has(k) ? 0 : v])) } : s;
            const { lang, pre, disp } = sidecarNameTokens(sv, roleToken);
            // A title titleIsToken flags is written with its first character escaped, which pctDecode reverses exactly; encoding only ever expands, so ONLY
            // such a title can reach a token's spelling. The title tested is the one written - the cut, whose escape encodeTitleCapped counts - and the earlier
            // spelling (headTrim) tests the full title as the previous sub_worker did, its two bytes joining the fixed budget.
            const fixed = `${dot}${videoBase}.s${s.index}${pre}.${lang}${disp}${mark}.${ext}`;
            const tokens = order.map((d) => d.token).filter((t) => `${pre}${disp}`.split('.').includes(t));
            const cost = tokens.reduce((n, t) => n + t.length + 1, 0);
            let room = NAME_BYTE_CAP - Buffer.byteLength(fixed, 'utf8') + cost;   // the bytes the tokens may take: the name without them fits when it is >= 0
            if (!onlyDisp && cost > room && room >= 0) {
                for (const t of tokens) { if (t.length + 1 <= room) room -= t.length + 1; else dropped.add(t); }
                kept.clear();
                continue;
            }
            const headToken = headTrim && titleIsToken(rawTitle, lang);
            const { enc: encRaw, cut, budget, truncated } = rawTitle
                ? encodeTitleCapped(rawTitle, Buffer.byteLength(fixed, 'utf8') + (headToken ? 2 : 0), headTrim, lang)
                : { enc: '', cut: '', budget: 0, truncated: false };
            if (ownBudget === null) ownBudget = budget;
            const collides = headTrim ? headToken : titleIsToken(cut, lang);
            const lost = onlyDisp ? [] : DISPOSITIONS.filter((d) => !kept.has(d.token) && !dropped.has(d.token)
                && !d.flags.some((f) => s.disposition?.[f] === 1) && titleGives(rawTitle, d) && !titleGives(cut, d));
            if (lost.length) { lost.forEach((d) => kept.add(d.token)); continue; }
            const lostOf = (flag) => order.filter((d) => dropped.has(d.token) && isFlag(d) === flag && (flag || !titleGives(cut, d))).map((d) => d.token);
            const encTitle = collides && encRaw ? `${pctEncode(encRaw.slice(0, 1), NEVER_SAFE)}${encRaw.slice(1)}` : encRaw;
            return { name: `${dot}${videoBase}.s${s.index}${encTitle ? `.${encTitle}` : ''}${pre}.${lang}${disp}${mark}.${ext}`, truncated,
                roleTokens: [...kept], rolesLost: lostOf(false), flagsLost: lostOf(true), budget: ownBudget };
        }
    };
    const sidecarBasename = (s, bundle, titleOf, onlyDisp, headTrim) => sidecarNameWithCut(s, bundle, titleOf, onlyDisp, headTrim).name;
    // The name a sidecar is spelled from: the track's name as the next pass reads it, in escMeta's form, as every write and import gives it. For a stand-in
    // (sidecarView: a fold's restamp, or the name carry's view of a kept stream - a .mov name's cut, or the kept handler beside a name the .mov box refuses)
    // that is the title it holds, else its named handler - never the source's mediaInfo its index still joins. So the next pass and container spell the same
    // name (measured: a quoted name, a .mov cut and a title restated into the handler each made the next extract write a second sidecar).
    const sidecarTitleOf = (v) => {
        if (!v.sidecarView) return nameTextOf(escMeta(mediaTitleFor(v)));
        const named = handlerTextOf(getTagCI(v.tags, 'handler_name'));
        return nameTextOf(escMeta(nameTextOf(v.tags?.title) || (isGenericHandler(named) ? '' : named)));
    };
    // The previous sub_worker's title for a track (earlierSidecarNames), read from the handler as stored: ffprobe's title tag, else mediaInfo's Title less each
    // part equal to the trimmed handler - so MediaInfoLib's mangled echo of a name stayed in it ('Fran√ßais Forced' for a .mov handler 'Français Forced').
    const earlierTitleOf = (s) => {
        const own = (s?.tags?.title || '').trim();
        if (own) return own;
        const handler = (getTagCI(s?.tags, 'handler_name') || '').trim();
        const mediaTitle = mediaInfoText(mediaInfoFor(s)?.Title).trim();
        if (!handler || !mediaTitle) return mediaTitle;
        return mediaTitle.split(' / ').filter((part) => part.trim() !== handler).join(' / ').trim();
    };
    // The previous sub_worker's role token beside that title, for a keyword the raw handler holds and the title lacks: none for an mkv title 'English SDH'
    // beside the same HANDLER_NAME, and none for a role at the front of a .mov handler of 256 bytes or more, which its length byte joined ('HSDH English ...'
    // gave 'w.s2.fra.srt').
    const earlierOnlyDisp = (d, s) => {
        const handler = String(getTagCI(s.tags, 'handler_name') || '').toLowerCase();
        const keywords = dispositionTypes[d.ff]?.keywords || [];
        return !!handler && matchesKeyword(handler, keywords) && !matchesKeyword(earlierTitleOf(s).toLowerCase(), keywords);
    };
    // The spellings the previous sub_worker (3.999.88, never released) gave the same track, so a sidecar already on disk under one counts as extracted,
    // not a second copy beside it: its own (earlierTitleOf, earlierOnlyDisp); the released 3.46.0's (the title tag alone, a token only for a real
    // flag); and off .mov, which no container conversion writes, the name of view (the stream as sidecarView gives it) as spelled before a conversion
    // moved it - out of a title, as the title token with no handler role token; out of an mp4 or .mov handler, with no title token and a token for each
    // role the name gives; a non-ASCII .mov handler name as its MacRoman echo, with a token for a role only the name as written spells. A title in any
    // of these is cut as that sub_worker cut a long one (headTrim). carried (remove_source=true only) adds the remove_source=false spelling a kept
    // stream's sidecar took, and every track's current spelling less a flag token its title gives (below). Each is {name, byText, own}: only an own
    // spelling that is not byText (it has a title or a handler role token) stands in by its name; any other is also another track's possible spelling -
    // an untitled track's own at that index, a neighbour a reorder moved there, a waiting import, a user's copy - so it stands in only by its cue texts
    // (sameCueText; measured: another track's sidecar was kept as this one's and remove_source stripped the stream, its text then nowhere).
    const earlierSidecarNames = (s, view, bundle, carried) => {
        const names = [];
        const add = (name, byText, own = false) => { if (!names.some((n) => n.name === name)) names.push({ name, byText, own }); };
        const own = sidecarBasename(s, bundle, earlierTitleOf, earlierOnlyDisp, true);
        // Its cut kept no role token, so under remove_source=true - where the import names the track from it - one that dropped a role the full title gives
        // and no flag holds stands in only by its text, renamed where the node can rename (adopted by name, the import brought the track back without it).
        const cutLost = removeSource && DISPOSITIONS.some((d) => titleGives(earlierTitleOf(s), d) && !titleGives(parseSidecar(own)?.title, d)
            && !d.flags.some((f) => s.disposition?.[f] === 1));
        add(own, own === sidecarBasename(s, bundle, () => '', () => false) || cutLost, true);
        add(sidecarBasename(s, bundle, (x) => x.tags?.title || '', () => false, true), true);
        if (readContainer !== 'mov') {
            const name = sidecarTitleOf(view);
            const mangled = macRoman(Buffer.from(name, 'utf8'));
            const gives = (t, d) => matchesKeyword(t.toLowerCase(), dispositionTypes[d.ff]?.keywords || []);
            add(sidecarBasename(view, bundle, () => name, () => false, true), false);
            add(sidecarBasename(view, bundle, () => '', (d, x) => gives(name, d) || handlerOnlyDisp(d, x, '')), true);
            if (mangled !== name) add(sidecarBasename(view, bundle, () => mangled, (d) => gives(name, d) && !gives(mangled, d), true), false);
        }
        if (carried) add(sidecarBasename(carried, bundle), false);
        // The current spelling less the token of each flag whose role its title already gives: the name a sidecar extracted before tag_disposition made a
        // flag of that role has, which the file API route, unable to list the folder, can only try by name (measured: a second sidecar uploaded beside it).
        const title = sidecarTitleOf(view);
        const unflagged = { ...view, disposition: { ...(view.disposition || {}) } };
        for (const d of DISPOSITIONS.filter((x) => titleGives(title, x))) d.flags.forEach((f) => { unflagged.disposition[f] = 0; });
        add(sidecarBasename(unflagged, bundle), true);
        return names;
    };
    // A name with its hidden-marker dot taken off, or null when it is not named after this video. The marker is a dot BEYOND the video's own: a
    // dot-prefixed video ('.Pilot.mkv') keeps its dot in videoBase, so its loose sidecar '.Pilot.s2.eng.srt' carries no marker, and stripping a leading
    // dot unconditionally left 'Pilot.s2.eng.srt', which no longer starts with the video's name - every sidecar extract wrote was then unreadable, and
    // with remove_source the subtitle survived only in a file import skipped without a word.
    const ownSidecarBare = (name) => (name.startsWith(`${videoBase}.`) ? name : (name.startsWith(`.${videoBase}.`) ? name.slice(1) : null));
    const parseSidecar = (name) => {
        const extMatch = name.match(SIDECAR_EXT_RE);
        if (!extMatch) return null;
        const rawExt = extMatch[1].toLowerCase();
        const bundle = rawExt === STYLED_BUNDLE.ext;
        if (!bundle && !IMPORT_EXTS.includes(rawExt)) return null;
        const ext = IMPORT_ONLY_EXTS[rawExt] || rawExt;   // own property only: rawExt has passed the IMPORT_EXTS membership test above
        // A bundle is written only by us, always dot-prefixed and always with the s<index> anchor (required below), so an unrelated .mks dropped
        // beside the video is left alone rather than muxed in blind.
        if (bundle && !name.startsWith('.')) return null;
        // The hidden-marker dot is taken off EVERY sidecar, not just bundles, so the rest parses identically either way. A hidden text sidecar is a real
        // arrival, not junk: clean_and_remux exports image subtitles dot-prefixed for external OCR, and the OCR comes back as ".<video>.s<n>.<lang>.srt"
        // with that dot intact - refusing it here stranded the user's OCR work in the library forever. Hiding a sidecar from media servers says nothing
        // about whether we should read it, and an unrelated hidden file is still rejected below by the videoBase and language-token requirements.
        const bare = ownSidecarBare(name);
        if (bare === null) return null;
        const mid = bare.slice(videoBase.length + 1, bare.length - extMatch[0].length);
        const toks = mid.split('.');
        if (!toks.length) return null;
        // Require (and consume) the bundle marker before anything else reads the trailing tokens, so a clean_and_remux image-subtitle export sharing the
        // .mks extension and the same name shape is rejected here rather than re-imported as a styled bundle. See STYLED_BUNDLE.mark.
        if (bundle) { if (toks[toks.length - 1] !== STYLED_BUNDLE.mark) return null; toks.pop(); }
        // Our own sidecars lead with an s<index> order marker; a fresh server-native sidecar (Movie.en.forced.srt) has none. Consume the
        // marker if present (index only keeps our names unique); otherwise index is null and the language token below MUST be a recognized
        // language (or und, below), so an unrelated .srt (Movie.backup.srt) is not mis-read as lang="backup" and imported as junk.
        const ours = /^s\d+$/.test(toks[0]);
        if (bundle && !ours) return null;
        const index = ours ? parseInt(toks.shift().slice(1), 10) : null;
        // Trailing dispositions, right-to-left. A DISP_AMBIGUOUS_LANG token only counts as a disposition when the token it would expose is a real language
        // AND is not one of our own name tokens: ICU names 'sdh' (Southern Kurdish), so on the language test alone our own '<video>.sN.sdh.hi.forced.srt'
        // would eat 'hi' as an SDH flag and then 'sdh' behind it, emptying toks and rejecting a name we wrote ourselves. With both halves Movie.en.hi.srt
        // still reads as English+SDH, while Movie.hi.srt, our own Movie.s3.Title.hi.srt and Movie.s3.sdh.hi.forced.srt all keep Hindi as the language.
        // A server-native name's flag tokens are read in any case (Movie.en.Forced.srt, Movie.en.HI.srt, as media servers take them); our own names are
        // written lowercase, so there a capitalised token is an encoded title (a track titled 'Forced'), never a flag.
        const low = (t) => (ours ? t : t.toLowerCase());
        const rawDisp = [];
        while (toks.length && DISP_TOKENS.has(low(toks[toks.length - 1]))) {
            const prev = low(toks[toks.length - 2] || '');
            if (DISP_AMBIGUOUS_LANG.has(low(toks[toks.length - 1])) && (DISP_TOKENS.has(prev) || EXTRA_TOKENS.has(prev) || !isRealLanguageToken(prev))) break;
            rawDisp.unshift(low(toks.pop()));
        }
        const dispTokens = [...new Set(rawDisp.filter((t) => !DISP_IGNORE.has(t)).map((t) => DISP_ALIAS[t] || t))];
        // A server-native name of role flags alone (<video>.sdh.srt, <video>.forced.srt) names no language, and imports as und carrying those flags - an
        // anchor as closed as a language token, so an unrelated file still cannot match. Our own names always spell a language.
        const flagsOnly = !ours && !toks.length && dispTokens.length > 0;
        if (!toks.length && !flagsOnly) return null;
        let lang = flagsOnly ? 'und' : toks.pop();                       // language is the next-from-right token
        if (!lang) return null;
        // Emby distinguishes same-language extras by appending a parenthesised description to the language token (Home Alone.English(Commentary).srt) rather
        // than by a flag. Split it so the language is still recognised and the description becomes the track title - only when the bare prefix really is a
        // language, so an ordinary bracketed token is still rejected below. Our own names can't reach here: sidecarBasename restricts lang to [a-z0-9-].
        let parenTitle = '';
        const parenMatch = !isRealLanguageToken(lang) && lang.match(/^([^()]+)\(([^()]+)\)$/);
        if (parenMatch && isRealLanguageToken(parenMatch[1])) { [, lang, parenTitle] = parenMatch; }
        // A server-native name has no s<index> anchor, so its language token must be a real language or und - spelled out (<video>.und.sdh.srt) or a
        // flags-only name's, a token as closed (above).
        if (!ours && lang !== 'und' && !isRealLanguageToken(lang)) return null;
        // Flags we park AHEAD of the language because media servers would choke on them there (EXTRA_DISPOSITIONS). Only our own s<index> names carry
        // them, and they sit between the encoded title and the language, so they are consumed here - before the residual-token count below decides what
        // is left is a title. A name that carries none of them simply skips this step.
        const extraTokens = [];
        const preRoles = [];
        while (ours && toks.length && (EXTRA_TOKENS.has(toks[toks.length - 1]) || DISP_TOKENS.has(toks[toks.length - 1]))) {
            const t = toks.pop();
            if (EXTRA_TOKENS.has(t)) extraTokens.unshift(t); else if (!DISP_IGNORE.has(t)) preRoles.unshift(DISP_ALIAS[t] || t);
        }
        // A real server-native sidecar names the FULL video basename then lang[.disp] - it never carries a title token. So for a
        // non-ours name any residual token is actually the tail of a LONGER sibling video's basename (Avatar.Extended.en.srt vs
        // Avatar.mkv): reject it, or the shorter video would mux the sibling's subtitle. Our s<index> names keep their title. Where the sibling video is
        // in the folder, the import passes its names over before they reach here (siblingNamed), the s<index>-shaped ones too.
        if (!ours && toks.length) return null;
        if (toks.length > 1) return null;                                // 0 or 1 residual token = the encoded title (our own s<index> sidecars only)
        const title = toks.length ? pctDecode(toks[0]) : parenTitle;
        const allRoles = [...new Set(dispTokens.concat(preRoles))];
        return {
            name, bundle, index, lang, title, rawTitle: toks.length ? toks[0] : undefined, ext, dispTokens: allRoles, extraTokens,
            disp: [...new Set(allRoles.concat(extraTokens).map(dispFfOf).filter(Boolean))],
        };
    };
    // Parse each scanned path as a sidecar, carrying its relative path along as the identity everything downstream keys on.
    const parseSidecarRel = (rel) => { const p = parseSidecar(relBasename(rel)); return p ? { ...p, rel } : null; };
    // Sidecar name n with its s<N> token at index i - the name the same track has at another index - or null when n has none.
    const atIndex = (n, i) => {
        const p = parseSidecar(n); const bare = ownSidecarBare(n);
        return p && p.index !== null ? `${n.slice(0, n.length - bare.length)}${videoBase}.s${i}.${bare.slice(`${videoBase}.s${p.index}.`.length)}` : null;
    };
    // ====== END SUBTITLE SIDECAR HELPERS ======

    // ====== UNMAPPED-NODE LIBRARY ACCESS (method_unmapped) ======
    // An unmapped node is handed a local MIRROR of the library, never the library itself, and Tdarr withholds the user's own path translators from it - so the
    // node can work out that the server calls this folder /media/Show and reach nothing at that path. Two ways out, both measured on a real Windows node:
    //   mount     - the server's path may simply work (a container bind-mount), and otherwise a Node Tag names where THIS node sees it ("media=M:\").
    //               Tags are the only PER-NODE setting a classic plugin can read - fetched from /api/v2/get-nodes with the serverURL/apiKey/nodeID the
    //               node config already carries.
    //   text_file - no directory access at all; the user lists the filenames and each is fetched by name through the download API.
    const SUBTITLE_LIST_SUFFIX = '.subtitles.txt';
    const subtitleListName = `${videoBase}${SUBTITLE_LIST_SUFFIX}`;   // one name for the file, rather than the same join at every site
    // The list's name meets the filesystem's NAME_BYTE_CAP as a sidecar's does: '' when it fits, else the cause, so neither side asks the server for a file no
    // filesystem can hold. The suffix is longer than a sidecar's, so a video name can leave room for its sidecars and none for its list.
    const listNameOver = Buffer.byteLength(subtitleListName, 'utf8') > NAME_BYTE_CAP
        ? `its name is ${Buffer.byteLength(subtitleListName, 'utf8')} bytes, over the ${NAME_BYTE_CAP}-byte filesystem limit` : '';
    const LIST_NAME_REMEDY = 'import on a node that can read the library folder, or rename the video and its sidecars shorter';
    const SUBTITLE_LIST_MAX = 1024 * 1024;   // one filename per line is a few KB; a file this size at the list's name is something else
    // seedSubtitleList answers '' for success and free prose for a real failure - but two of the values the caller compares its answer
    // against are NOT failures and the caller has to tell them apart to decide whether to warn. Naming them makes that a comparison against
    // a constant rather than against a sentence someone may reasonably reword, which would turn a healthy state into a ☒ on every pass.
    const LIST_SEED_EXISTS = 'exists';                              // the library already holds a list; nothing to create, nothing to say
    const LIST_SEED_NOTHING = 'nothing was placed to list';         // the caller's own answer when no sidecar landed, so there is nothing to list yet
    // Spawn ceilings for the helpers below, named once. curl counts SECONDS and spawnSync MILLISECONDS, so each pair is derived from a single number rather
    // than written twice - the two spellings of one duration are exactly what drifts. Sized by what the call actually moves: the node registry is a small
    // JSON document and a library file transfer is not. Each is a ceiling on a hang, not a target.
    const NODE_TAG_FETCH_S = 30;
    const LIBRARY_DOWNLOAD_S = 600;
    const SUBTITLE_LIST_UPLOAD_S = 300;
    // And the matching ceiling on how much a spawn may write back. Exceeding maxBuffer KILLS the child and reports a failure that never
    // happened, so this is sized for the largest legitimate output of any caller, not for the smallest that usually suffices: cueLoss's
    // listing of every packet of every subtitle stream, which grows with the file (a row of about 15 bytes a packet, so about 1.5 MB at 10^5
    // packets), against a few kB for the node registry JSON, an ffprobe -show_streams document or ffmpeg's error-level stderr. Named once for
    // the same reason the durations are: an unlabelled ceiling gives nobody raising it a way to tell whether the number was chosen or copied.
    const SPAWN_MAX_OUTPUT_BYTES = 8 * 1024 * 1024;

    // This node's Node Tags, as [key, value] pairs. One request, memoised, and only ever made when something actually needs it. Tdarr maintains entries in
    // the SAME field - a node restart rewrites it to e.g. "unmapped,media=M:\" - so the field is shared, not ours: split on commas and keep only the
    // "key=value" tokens, leaving Tdarr's own bare tags alone rather than assuming the field contains nothing but our setting.
    const nodeTagPairs = (() => {
        let cached = null;
        return () => {
            if (cached) return cached;
            cached = [];
            const url = serverApiUrl();
            if (!url) return cached;
            const r = spawnSync('curl', ['-sS', '-m', String(NODE_TAG_FETCH_S), ...apiAuthArgs(), `${url}/api/v2/get-nodes`],
                { encoding: 'utf8', timeout: NODE_TAG_FETCH_S * 1000, maxBuffer: SPAWN_MAX_OUTPUT_BYTES, input: apiAuthInput() });
            if (r.error || r.status !== 0) return cached;
            try {
                const reg = JSON.parse(String(r.stdout || '')) || {};
                const me = reg[String(nodeConfig.nodeID || '')] || Object.values(reg).find((n) => n && n.nodeName === nodeConfig.nodeName);
                const raw = me && me.nodeTags;
                const tags = Array.isArray(raw) ? raw : String(raw || '').split(',');
                cached = tags.map((t) => String(t).trim()).filter(Boolean)
                    .map((t) => { const i = t.indexOf('='); return i === -1 ? null : [t.slice(0, i).trim(), t.slice(i + 1).trim()]; }).filter(Boolean);
            } catch (e) { /* a non-JSON reply just means no tags are available */ }
            return cached;
        };
    })();

    // The library directory as THIS node can actually open it, or '' with the reason it could not. Candidates are tried in order and each is PROBED - a
    // path is only accepted once a real readdir succeeds, never because its shape looked right. ENOENT and EACCES are reported apart because they send
    // you to different places: a wrong value versus a path that exists but this node has no credentials for (typically Tdarr running as a service).
    // `writable` (dirWritable) steers ROUTING, never acceptance: a read-only mount is still the best possible view for reads (scans, dedup, feeding
    // ffmpeg inputs), while every write falls back to the file API exactly as if no mount had resolved. A writable candidate is preferred over an
    // earlier read-only one - both name the same library, and taking the writable view spares the API round-trips. Can this node write into dir?
    // access(W_OK) answers truthfully on Linux and macOS, but on Windows it answers yes for EVERY directory (libuv's fs__access: "Directories cannot be
    // read-only on Windows" - ACLs and read-only shares alike), and a wrong yes aims extract's sidecar outputs at a read-only mount, where ffmpeg fails
    // the whole command and the file is quarantined on every requeue. So on Windows the answer takes a real write: a zero-byte dot-named file created
    // exclusively and removed in the same breath. That is the one place a file appears in the library for the probe's sake, and only on Windows, where
    // nothing cheaper is truthful; a media server skips a dotfile, and one stranded by a crash between the two calls is a zero-byte dotfile, inert.
    const dirWritable = (dir) => {
        if (process.platform !== 'win32') {
            try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch (e) { return false; }
        }
        const probe = path.join(dir, `.awk_write_probe_${process.pid}_${Date.now()}`);
        try { fs.closeSync(fs.openSync(probe, 'wx')); } catch (e) { return false; }
        try { fs.unlinkSync(probe); } catch (e) { /* inert if it stays - see above */ }
        return true;
    };
    const resolveMountedLibDir = () => {
        const serverDir = serverSidePath(libDir);
        if (!serverDir) return { dir: '', why: `no path translator maps ${libDir} back to the server, so this node cannot name the library at all` };
        const candidates = [['the server\'s own path', serverDir]];
        for (const [k, v] of nodeTagPairs()) {
            const root = `/${String(k).replace(/^\/+/, '')}`;
            const norm = serverDir.replace(/\\/g, '/');
            // The tag must name a whole leading folder: "media" claims /media/TV, never /mediastore/TV or /media2. The remainder always starts with a
            // separator, so a drive-letter value ("M:" or "M:\") joins to the absolute M:\TV rather than the drive-relative M:TV.
            const rest = norm.startsWith(root) ? norm.slice(root.length) : null;
            if (rest === null || (rest && !rest.startsWith('/'))) continue;
            candidates.push([`Node Tag "${k}=${v}"`, path.normalize(String(v).replace(/[\\/]+$/, '') + (rest || '/'))]);
        }
        const tried = []; let readOnly = null;
        for (const [label, dir] of candidates) {
            try { fs.readdirSync(dir); } catch (e) {
                const code = (e && e.code) || '';
                tried.push(`${label} (${dir}) - ${code === 'ENOENT' ? 'not there'
                    : (code === 'EACCES' || code === 'EPERM' ? 'exists but unreadable from this node, check credentials' : code || e.message)}`);
                continue;
            }
            if (dirWritable(dir)) return { dir, via: label, writable: true };
            if (!readOnly) readOnly = { dir, via: label, writable: false };
        }
        if (readOnly) return readOnly;
        return { dir: '',
            why: `nothing reachable. Tried: ${tried.join('; ')}${nodeTagPairs().length ? '' : '. No "key=value" Node Tag is set for this node'}` };
    };
    // Reads unmappedMode, which is declared with the other dropdown reads further down - so this closure must stay lazy (called, never evaluated here).
    const mountedLib = (() => {
        let c = null;
        return () => { if (!c) c = (isUnmappedNode && unmappedMode === 'mount') ? resolveMountedLibDir() : { dir: '' }; return c; };
    })();

    // Every path below goes through these rather than libDir/isUnmappedNode directly, and READS and WRITES route independently: any resolved mount serves
    // reads (workLibDir), but only a WRITABLE one serves writes - a read-only mount reads like a mapped node while placing every write through the file
    // API. readViaApi is "no library view at all" (existence checks must ask the server); placeViaApi is "no writable view" (sidecars go up by upload, and
    // deletion can only happen in the server's own post-processing pass). serverDestFor names a sidecar's upload destination in SERVER space, and it must
    // derive from libDir, never workLibDir(): the translators map the node MIRROR back to the server, a mount tree matches no translator prefix, and a
    // mount-joined path would therefore translate to '' and refuse an upload the mirror path can name.
    const workLibDir = () => mountedLib().dir || libDir;
    const libPathOf = (...parts) => path.join(workLibDir(), ...parts);   // a path in the NODE's view of the library; libDir joins are server/mirror space
    const readViaApi = () => isUnmappedNode && !mountedLib().dir;
    const placeViaApi = () => isUnmappedNode && !(mountedLib().dir && mountedLib().writable);
    const serverDestFor = (name) => serverSidePath(path.join(libDir, name));
    // Whether the node's view of the library holds an entry spelled exactly `name`: a symbolic link counts, dangling or not, and a case variant does not -
    // fs.existsSync follows a link, and on APFS and NTFS ignores case (measured: a dangling link read as absent, and 'Director NOTES' as present beside
    // 'Director Notes'). Where the directory cannot be listed, any entry at the path counts.
    const entryAt = (name) => {
        try { return fs.readdirSync(workLibDir()).includes(name); } catch (e) { return fs.existsSync(libPathOf(name)) || isSymlinkAt(libPathOf(name)); }
    };
    // The spelling the node's view holds for `name`, which an existence check on a case-insensitive disk (APFS, NTFS) confirms whatever its case: the
    // entry spelled exactly so, else the listing's case variant of it, else `name` itself - always where the node has no view and asks the server.
    const onDiskName = (name) => {
        const fold = (n) => n.normalize('NFC').toLowerCase();
        if (readViaApi()) return name;
        try {
            const listed = fs.readdirSync(workLibDir());
            return listed.includes(name) ? name : listed.find((n) => fold(n) === fold(name)) || name;
        } catch (e) { return name; }
    };
    // A path, or an fs error message carrying one, echoed into infoLog: sanitised like every echo (logSafe), but never cut - PATH_MAX already bounds it,
    // and the tail a cap would drop is the part that names the file. The library directory is the user's own name, so it can hold a newline.
    const logPath = (v) => logSafe(v, Infinity);

    // Fetch one library file to a local path, through the only read an unmapped node has. It addresses a single KNOWN path, which is exactly why the list has
    // to live at a name we can compute rather than one we would have to go looking for. Written straight to disk by curl, never buffered back through
    // spawnSync, so a large sidecar cannot silently exceed maxBuffer and report a failure that never happened. curl's EXIT STATUS is part of the success test,
    // not just the HTTP code: a transfer that dies after the response headers - the -m timeout, a dropped connection - still reports %{http_code} 200 and
    // leaves a non-empty file, so testing the code alone would call a truncated download complete. Returns { ok, serverAnswered, why }. serverAnswered is TRUE
    // only when curl exited 0 and the server sent a definitive non-200 answer (the download endpoint returns HTTP 400 for a missing file, 501 when unmapped
    // nodes are disabled) - i.e. the file genuinely is not retrievable, which a caller may treat as "nothing there". It is FALSE for every way the server was
    // NOT reached to a conclusion - no configured URL, a spawn/connection error, or a transfer that timed out or dropped mid-stream - because then the file may
    // well exist and we simply could not read it, so the two must not be conflated. `maxBytes`, when given, has curl refuse a larger file before writing any of
    // it (the server sends its length). That file EXISTS, so the answer is serverAnswered FALSE - a caller must never read it as "nothing there". `empty`
    // marks the 200 with no body: the file is there, holding nothing.
    const downloadLibraryFile = (dest, local, maxBytes) => {
        const url = serverApiUrl();
        if (!url) return { ok: false, serverAnswered: false, why: 'the node config carries no server URL' };
        try { fs.mkdirSync(path.dirname(local), { recursive: true }); } catch (e) { /* already there */ }
        const r = spawnSync('curl', ['-sS', '-m', String(LIBRARY_DOWNLOAD_S), ...(maxBytes ? ['--max-filesize', String(maxBytes)] : []),
            '-o', local, '-w', '%{http_code}', ...apiAuthArgs(),
            '-X', 'POST', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ filePath: dest }), `${url}/api/v2/file/download`],
            { encoding: 'utf8', timeout: LIBRARY_DOWNLOAD_S * 1000, input: apiAuthInput() });
        const code = String(r.stdout || '').trim();
        let size = 0; try { size = fs.statSync(local).size; } catch (e) { size = 0; }
        if (!r.error && r.status === 0 && code === '200' && size > 0) return { ok: true, serverAnswered: true, why: '' };
        const empty = !r.error && r.status === 0 && code === '200';   // the file is there and holds nothing
        try { fs.unlinkSync(local); } catch (e) { /* nothing landed */ }
        if (r.error) return { ok: false, serverAnswered: false, why: `download failed (${r.error.code || r.error.message})` };
        if (maxBytes && r.status === CURL_FILESIZE_EXCEEDED) return { ok: false, serverAnswered: false, why: `it is over the ${maxBytes}-byte limit` };
        return r.status === 0
            ? { ok: false, serverAnswered: true, why: `HTTP ${code || 'no response'}`, empty }
            : { ok: false, serverAnswered: false, why: `the transfer did not complete (curl exit ${r.status === null ? 'signalled' : r.status})` };
    };

    // Pull every listed sidecar into this node's mirror at the same relative path - everything downstream (dedup hash, -i inputs, marker) then works on
    // ordinary local files. A name missing because an earlier pass imported and cleaned it up is the list going stale in the ordinary way (the list is
    // seeded once, never rewritten); the marker is what tells that apart from a failure - without it a completed round trip reports one warning per
    // subtitle it successfully handled. The NAME is checked BEFORE anything is fetched: readSubtitleList only proves an entry stays inside the video's
    // folder, and the destination is in the mirror that also holds the video being transcoded - a line naming the video itself would have curl truncate
    // it, or delete it on an HTTP error, before any downstream test ran. An entry has to parse as a sidecar to be usable at all, so testing here costs
    // nothing and is the only place the test is in time.
    const fetchListedSidecars = (rels, embeddedAlready, byName) => {
        const got = [];
        for (const rel of rels) {
            if (!parseSidecarRel(rel)) {
                response.infoLog += `☒[method_unmapped=text_file] ${subtitleListName} lists ${logSafe(rel)}, which is not a recognised sidecar name`
                    + ' - skipping\n';
                continue;
            }
            const dest = serverSidePath(path.join(libDir, rel));
            if (!dest) { response.infoLog += `☒[method_unmapped=text_file] Cannot work out the server path for ${logSafe(rel)}\n`; continue; }
            const dl = downloadLibraryFile(dest, path.join(libDir, rel));
            if (dl.ok) { got.push(rel); continue; }
            // A caption staging file fetched by name (ccUnlisted) may not be on the list at all, and this pass placed or found it, so its failure line makes
            // no claim about the list, nor that an earlier pass embedded it.
            if (byName) { response.infoLog += `☒[method_unmapped=text_file] Could not fetch ${logSafe(rel)} back from the library - ${dl.why}\n`; continue; }
            if (embeddedAlready && embeddedAlready.has(rel)) {
                response.infoLog += `☑[method_unmapped=text_file] ${subtitleListName} still lists ${logSafe(rel)}, which an earlier pass already embedded`
                    + ' and removed\n';
                continue;
            }
            response.infoLog += `☒[method_unmapped=text_file] ${subtitleListName} lists ${logSafe(rel)} but it could not be fetched - ${dl.why}\n`;
        }
        return got;
    };

    // Extract seeds the list once and then never touches it again - it is the user's file from that moment, and rewriting it every pass would quietly
    // discard the OCR'd subtitles they added, which is the one failure that would make the feature untrustworthy. The header explains itself, so opening
    // the file is enough to understand it.
    const seedSubtitleList = (rels) => {
        if (listNameOver) return `${listNameOver}, so a text_file import cannot find these sidecars - ${LIST_NAME_REMEDY}`;
        const dest = serverSidePath(path.join(libDir, subtitleListName));
        if (!dest) return `no path translator maps ${libDir} back to the server`;
        const there = sidecarExistsRemote(dest);
        if (there.state === 'present') return LIST_SEED_EXISTS;
        if (there.state === 'unknown') return `could not confirm whether one is already in the library (${there.why}), so it was left alone`;
        const body = [
            `# Subtitles to import for ${logPath(path.basename(libFilePath))} - one filename per line.`,
            '# Lines starting with "# " are ignored. This file was created once, automatically; it is yours to edit now.',
            '# A backslash is read as a folder separator, so a file whose own name contains one cannot be listed here.',
            '# Add any subtitle you have made yourself here - for example one you OCR\'d from an exported image subtitle -',
            '# naming it the same way as the lines below, since the language, title and flags are read from the filename.',
            ...rels,
            '',
        ].join('\n');
        // Staged in a private mkdtemp directory for the same reason placeSidecars is: a pid-derived name in the world-writable temp dir can be pre-created
        // as a symlink by another local user, and writeFileSync follows it. The inner name is fixed, so nothing user-supplied reaches curl's -F syntax.
        let stageDir = '';
        try { stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_sublist_')); }
        catch (e) { return `could not stage the list (${e && e.message ? e.message : e})`; }
        const tmp = path.join(stageDir, 'list.txt');
        try { fs.writeFileSync(tmp, body); } catch (e) {
            try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch (e2) { /* best effort */ }
            return `could not stage the list (${e && e.message ? e.message : e})`;
        }
        // Same endpoint and the same load-bearing field order as a sidecar placement, so it goes through the same helper - a shorter timeout because a
        // list is a few hundred bytes where a sidecar is bounded by the container.
        const up = uploadLibraryFile(dest, tmp, SUBTITLE_LIST_UPLOAD_S);
        try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return up.ok ? '' : up.why;
    };

    // One line per filename, '# ' for comments. Deliberately the simplest format that can be hand-edited without getting quoting wrong, because maintaining
    // it IS the point - it is how a subtitle OCR'd from an exported image sub announces itself. It must hold every name extract seeds, and those start with
    // the video's own name, which can itself begin with '#' ('#Alive (2020).mkv') or a space: so a comment is '#' followed by a space or nothing, and only
    // TRAILING space is forgiven (a name always ends in its extension). A leading byte-order mark, which some editors save, is dropped. Every entry is
    // confined to the library folder: '..', an absolute path and a UNC path are all rejected outright, and the joined result is then resolved and
    // re-checked to stay under the directory, so anything that slips the syntactic tests fails on the outcome instead.
    const readSubtitleList = (text) => {
        const ok = []; const bad = []; const seen = new Set();
        for (const line of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
            const entry = line.trimEnd();
            if (!entry || /^#(\s|$)/.test(entry)) continue;
            const norm = entry.replace(/\\/g, '/');
            if (/^([a-zA-Z]:|\/|\\)/.test(entry) || norm.startsWith('//')) {
                bad.push([entry, 'absolute paths are not allowed, name a file inside the video\'s own folder']); continue;
            }
            if (norm.split('/').includes('..')) { bad.push([entry, '".." is not allowed, a listed file must sit inside the video\'s own folder']); continue; }
            const full = path.resolve(workLibDir(), norm);
            if (full !== path.resolve(workLibDir()) && !full.startsWith(path.resolve(workLibDir()) + path.sep)) {
                bad.push([entry, 'resolves outside the video\'s folder']); continue;
            }
            // In the one spelling every name test compares (the caption stop, isCcSidecar, the marker): './x' and 'subs//x' as 'x' and 'subs/x'. A name
            // listed twice is one file, fetched and imported once (a Set: a list may hold a million bytes of names).
            const name = path.posix.normalize(norm);
            if (!seen.has(name)) { seen.add(name); ok.push(name); }
        }
        return { ok, bad };
    };
    // ====== END UNMAPPED-NODE LIBRARY ACCESS ======

    // ====== SIDECAR SCAN / HASH / DEDUP (both node types) ======
    // The spawn ceiling for the subtitle reads below - the text hash (every read of it on a pass together), the round trip and cueLoss's cue count: it scales
    // with the container, and is a ceiling on a hang, not a target.
    const SUB_EXTRACT_TIMEOUT_MS = 600000;
    // Where a sidecar can legitimately live. Plex is the only one of the three servers that reads a SUBFOLDER: it accepts `subs` or `subtitles` beside the
    // video (the season directory for a show), with the files inside named exactly as they would be beside the video. Jellyfin reads only the video's own
    // directory - subfolder support is an open feature request there, not behaviour - and Emby documents no subfolder either. So IMPORT reads all of them,
    // because pulling a Plex-only layout into the container is what makes those subtitles work on every server, while EXTRACT only ever writes beside the
    // video, the one location all three read. Matched case-insensitively: the docs say lowercase, users type Subs.
    const SIDECAR_SUBDIRS = ['subs', 'subtitles'];
    // The extensions of a video beside this one whose sidecars the import passes over (siblingNamed): Tdarr's default library filter and the other video
    // containers ffmpeg names a file by.
    const SIBLING_VIDEO_RE = /\.(mkv|mk3d|mp4|m4v|mov|qt|avi|divx|wmv|asf|flv|webm|ogv|ogm|mpg|mpeg|vob|evo|ts|m2ts|mts|m2t|3gp|wtv|mxf|rmvb|iso)$/i;
    // Every entry under the video's directory and those subfolders, as a path RELATIVE to the video's directory ('name' or 'subs/name'). Sorted at both
    // levels because readdir order is filesystem-dependent (ext4 hash order vs APFS): the callers that do NOT re-sort - the unparseable-name warnings and the
    // post-processing deletion pass - then report and delete in the same order on every node. Import re-sorts into original stream order (byOriginalPosition).
    // A relative path is also what the marker stores, so a sidecar in a subfolder is distinguishable from a same-named one beside the video.
    // Only a regular file, or a link to one, can be a sidecar; anything else at a sidecar-shaped name goes to `irregular` for the import to name. Read as a
    // sidecar, a directory reached ffmpeg as an -i it refuses, failing the file on every requeue, and a FIFO blocked the read until something wrote to it,
    // hanging the worker with no timeout (the spawn ceilings cover child processes, not an fs read).
    const scanSidecarDirs = () => {
        let top;
        try { top = fs.readdirSync(workLibDir(), { withFileTypes: true }); } catch (e) { return { err: e }; }
        const rels = []; const irregular = [];
        const byName = (a, b) => (a.name < b.name ? -1 : (a.name > b.name ? 1 : 0));
        const regular = (d, full) => d.isFile() || (d.isSymbolicLink() && (() => { try { return fs.statSync(full).isFile(); } catch (e) { return false; } })());
        const subs = [];
        for (const d of top.sort(byName)) {
            if (d.isDirectory() && SIDECAR_SUBDIRS.includes(d.name.toLowerCase())) subs.push(d.name);
            else (regular(d, libPathOf(d.name)) ? rels : irregular).push(d.name);
        }
        for (const s of subs) {
            let inner = [];
            // unreadable subfolder: the sidecars beside the video still import
            try { inner = fs.readdirSync(libPathOf(s), { withFileTypes: true }); } catch (e) { continue; }
            for (const d of inner.sort(byName)) (regular(d, libPathOf(s, d.name)) ? rels : irregular).push(`${s}/${d.name}`);
        }
        return { rels, irregular };
    };
    // Import order = the ORIGINAL stream order. Our own names carry the source stream index in their s<index> anchor, and that is the whole point of it:
    // a round trip should hand the tracks back in the order it found them, not in the order their names happen to sort (a plain lexical sort puts s11
    // ahead of s2). A server-native sidecar has no anchor, so it has no original position to restore and goes after the ones that do. The relative path
    // breaks ties, so the import order is identical on every node whatever order a filesystem listed the entries in.
    const byOriginalPosition = (a, b) => (a.index === null ? Infinity : a.index) - (b.index === null ? Infinity : b.index)
        || (a.rel < b.rel ? -1 : (a.rel > b.rel ? 1 : 0));

    // How many cues show a viewer any text - the count a sidecar and what ffmpeg kept of it are compared on (deletionLoss). Tags and overrides are taken
    // out first (untagged), and a cue left with nothing is not counted on either side: ffmpeg drops an empty srt cue on the way in, mov_text also one
    // holding only tags, it keeps an empty ass Dialogue (measured on 8.1.2), and the import leaves an empty WebVTT cue out of Matroska
    // (VTT_EMPTY_CUE_DROP) - none of which shows anything on screen. Nor is a cue that ends no later than it starts: mov_text drops one, Matroska keeps it
    // (measured on 8.1.2 in srt, vtt and ass: cc_dec writes one last in every caption sidecar).
    const textCueCount = (text, ext) => cueTexts(text, ext, true).filter((t) => untagged(t).trim()).length;
    // The blocks ffmpeg's subtitle text reader cuts text into (ff_subtitles_read_text_chunk): line breaks ahead of a block are skipped, and one ends at a
    // second line break in a row - a CR counting only after the block's first, so where lines end at CR alone a block runs on past its first blank line -
    // or at a fourth line-break character in a row.
    const vttBlocks = (text) => {
        const blocks = []; let block = ''; let eols = ''; let breaks = 0; let afterCr = false;
        const cut = () => { if (block) blocks.push(block); block = ''; eols = ''; breaks = 0; afterCr = false; };
        for (const c of String(text)) {
            if (c !== '\r' && c !== '\n') { block += eols + c; eols = ''; breaks = 0; continue; }
            if (!block) continue;
            breaks += c === '\n' || afterCr ? 1 : 0;
            eols += c; afterCr = c === '\r';
            if (breaks === 2 || eols.length === 4) cut();
        }
        cut();
        return blocks;
    };
    // A WebVTT timing stamp as ffmpeg's reader parses one (read_ts): [h:]m:s.ms, each number after optional white space and sign, as sscanf's %u takes it -
    // C's white space (space, \t, \n, \v, \f, \r), not \s, which also takes a no-break space that stops ffmpeg's read (measured on 8.1.2).
    const VTT_STAMP = /^[ \t\n\v\f\r]*[+-]?\d+:[ \t\n\v\f\r]*[+-]?\d+(?::[ \t\n\v\f\r]*[+-]?\d+)?\.[ \t\n\v\f\r]*[+-]?\d+/;
    // How many cues of WebVTT text ffmpeg's reader turns into a zero-byte packet, the ones VTT_EMPTY_CUE_DROP leaves out, read block by block as it reads
    // them (webvttdec.c): a block opening with WEBVTT, STYLE, REGION or NOTE is skipped whole, a cue glued to it included; in any other the timing is the
    // first line, or what follows a cue id (a first line holding no -->) and one line break; a timing whose start or end stamp ffmpeg cannot read ends the
    // read; and a cue is empty when nothing follows its end stamp, its settings and one line break. A cue of spaces or &nbsp; is text to it and stays.
    // Measured against 8.1.2's zero-byte packets on 3,000 generated texts - LF, CRLF and CR alone; glued, id'd, empty and space-only cues; NOTE blocks;
    // unreadable stamps, a missing arrow, two id lines, an id and a blank line - all equal.
    const emptyVttCueCount = (text) => {
        let empty = 0;
        for (const block of vttBlocks(text)) {
            if (/^\uFEFF?(WEBVTT|STYLE|REGION|NOTE)/.test(block)) continue;
            const id = block.slice(0, block.search(/[\r\n]|$/));
            const timing = id.includes('-->') ? block : block.slice(id.length).replace(/^\r?\n?/, '');
            const arrow = timing.indexOf('-->');
            const end = arrow < 0 ? '' : timing.slice(arrow + 3).replace(/^[ \t]*/, '');
            if (!VTT_STAMP.test(timing) || !VTT_STAMP.test(end)) break;
            if (!end.replace(/^[^\n\r\t ]*[ \t]*[^\r\n]*\r?\n?/, '')) empty += 1;
        }
        return empty;
    };

    // Does decoded subtitle text contain any actual CUES? Only srt writes a genuinely 0-byte file when it has nothing to say - webvtt still writes its WEBVTT
    // header and ass its whole [Script Info]/[V4+ Styles] preamble - so a size test alone would call an empty ass track populated. Both timed formats mark
    // every cue with the '-->' arrow, and ass marks every line of dialogue with a Dialogue: key, so one token per format settles it.
    const hasNoCues = (text, ext) => {
        if (!String(text).trim()) return true;
        // The leading class must exclude every character `^` can follow under /m, or the two overlap and the match is quadratic: from each of N line
        // starts the greedy star runs to the end of the whitespace run and gives a character back at a time testing for `D`, and on text with no
        // Dialogue line ahead of it none of those N attempts can succeed. JS has FOUR line terminators - \n, \r, U+2028, U+2029 - and `\s` matches
        // all of them, so `[^\S\r\n]` is NOT enough: it still overlaps on U+2028/U+2029 and stays quadratic (measured 23.7 s on 100k U+2028 versus
        // 12.7 ms on 2M newlines, so an LF-only test would report it fixed). The plain `^\s*Dialogue\s*:` form measured 4.14 s on 50k blank lines and
        // 66.9 s on 200k; this one, 424 ms on a 64 MiB blank-line file - the size the sidecar path actually permits, and one the plain form never
        // returns from. Behaviour is unchanged: `^` already anchors at the start of the Dialogue line, so the class only ever needed to skip the
        // indent on the cue's OWN line. The trim() above is no protection - one non-whitespace byte defeats it, and every real ass has [Script Info].
        return ext === 'ass' ? !/^[^\S\r\n\u2028\u2029]*Dialogue\s*:/mi.test(text) : !/-->/.test(text);
    };

    // Subtitle-file bytes as ffmpeg's text reader decodes an srt or ass (ff_text_init_avio, libavformat/subtitles.c, 8.1): a UTF-16 LE or BE byte-order mark
    // selects UTF-16, a UTF-8 one is dropped, else UTF-8. Its WebVTT demuxer reads raw bytes, so a .vtt is UTF-8 (measured on 8.1.2: a UTF-16 srt or ass with
    // the mark imports whole; a UTF-16 vtt, or an srt without the mark, fails to open, exit 183; an ass or vtt without the mark opens, as lrc or webvtt, into
    // an empty track, exit 0). A user's edit saved as UTF-16 reads as its text. `readable` is false when UTF-8 bytes are not valid UTF-8: ffmpeg's subtitle
    // decoder drops every cue holding such a byte and still exits 0, unless more than two thirds of them fail, when the run exits 69 (-max_error_rate; measured
    // on 8.1.2 with Windows-1252 srt cues, into mkv and mp4 alike). An ass/ssa's header and Comment lines are no cue: Matroska copies them through as bytes
    // (measured: a Windows-1252 font name and Comment, every Dialogue back whole), so only its Dialogue lines must be UTF-8 for `readable`. `whole` is the
    // whole file's answer, which mov_text needs (the import's refusal has the why).
    const ffmpegText = (buf, ext) => {
        const at = (...mark) => mark.every((x, i) => buf[i] === x);
        if (ext !== 'vtt' && (at(0xff, 0xfe) || at(0xfe, 0xff))) {
            const body = Buffer.from(buf.subarray(2, buf.length - (buf.length % 2)));
            return { text: (at(0xfe, 0xff) ? body.swap16() : body).toString('utf16le'), readable: true, whole: true };
        }
        const utf8 = (b) => { try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch (e) { return false; } };
        const whole = utf8(buf);
        const dialogue = () => Buffer.from(buf.toString('latin1').split(/\r\n|\r|\n/).filter((l) => /^\s*Dialogue\s*:/i.test(l)).join('\n'), 'latin1');
        return { text: buf.toString('utf8', at(0xef, 0xbb, 0xbf) ? 3 : 0), readable: whole || ((ext === 'ass' || ext === 'ssa') && utf8(dialogue())), whole };
    };
    // The same stat-first rule for the other library files read whole as TEXT - the caption sidecar and the subtitle list sit at names anyone can put a
    // file at. Over the cap, or not a regular file (a FIFO would block the read; see scanSidecarDirs), it throws like an unreadable file, so each caller's
    // catch keeps its own failure direction; `overCap` and `notRegular` let one say why.
    const readTextCapped = (p, cap) => {
        const st = fs.statSync(p);
        if (!st.isFile()) throw Object.assign(new Error('it is not a regular file'), { notRegular: true });
        if (st.size > cap) throw Object.assign(new Error(`it is ${st.size} bytes, over the ${cap}-byte limit`), { overCap: true });
        return ffmpegText(fs.readFileSync(p), path.extname(p).slice(1).toLowerCase()).text;
    };
    // Whether decoded text holds a NUL beside other text: ffmpeg's text reader ends the subtitle at a NUL (measured on 8.1.2: one in an srt's second cue
    // imports the first cue alone), and UTF-16 without the mark opens as no srt at all and as an empty ass or vtt track, so such a file is never empty, never
    // matched by its text, and never deleted or written over; under remove_source=true it is not taken by its name either. Text of NULs and whitespace alone
    // holds nothing, as a 0-byte file does, and is empty. A run of NULs and whitespace that starts after the last line ends is padding - an editor's or a
    // preallocating writer's - and is left out: 8.1.2 reads every cue before it (measured: 3 srt, vtt and ass cues, then 4 KiB of zeros, into mkv and mp4).
    // NULs straight after a cue's text are not: an srt loses that cue (measured). An index walk, as nameTextOf's: a /[\0\s]+$/ strip backtracks quadratically
    // on a long interior run.
    const unreadableText = (text) => {
        let b = text.length;
        while (b > 0 && (text[b - 1] === '\0' || /\s/.test(text[b - 1]))) b -= 1;
        const tail = text.slice(b); const nul = tail.indexOf('\0');
        const body = nul >= 0 && /[\r\n]/.test(tail.slice(0, nul)) ? text.slice(0, b) : text;
        return body.includes('\0') && /[^\0\s]/.test(body);
    };
    // How many cues of srt or vtt text mov_text cuts short: it shows one cue at a time, so a cue that runs past the next one's start ends there (measured
    // on 8.1.2: of 1-5, 2-3, 4-6, 4.5-7, 8-9, 8-9.5 and 10-11 s, the first, third and fifth came back ending at 2, 4.5 and 8 s, the rest whole and the
    // count unchanged). Each timing line's two stamps, in order of start, by one anchored pattern per line (CUE_TIMING), on the text as ffmpeg decodes
    // it: timingApart's stamps come from the raw bytes, which hold none on a UTF-16 sidecar.
    const cuesCutByOverlap = (text) => {
        const cues = [];
        for (const line of String(text).split(/\r\n|\r|\n/)) {
            const m = CUE_TIMING.exec(line);
            if (m) cues.push([hmsSeconds(m[2]), hmsSeconds(m[4])]);
        }
        cues.sort((a, b) => a[0] - b[0]);
        return cues.filter(([, stop], i) => i + 1 < cues.length && stop > cues[i + 1][0]).length;
    };
    // WebVTT's built-in colour classes (the spec's default classes): a cue's text colour, and with bg_ its background. Matched without case, which can
    // only over-report.
    const VTT_COLOUR_CLASSES = new Set(['white', 'lime', 'cyan', 'red', 'yellow', 'magenta', 'blue', 'black']);
    // What importing a sidecar provably DROPS, so remove_source never deletes the only complete copy (deletionLoss). Measured on jellyfin-ffmpeg 7.1.4 by
    // muxing each shape into mkv and mp4 and extracting it back. Into Matroska an srt or ass/ssa survives whole - spaces, timestamp spelling, cue order,
    // tag case and Comment placement are re-serialised, nothing visible changes - and a WebVTT loses only its STYLE and REGION blocks, which ffmpeg's WebVTT
    // reader drops on the way in: the Matroska block keeps each cue's id, its settings (align/position/line) and every tag, and the copy extract gives
    // them back (TEXT_SUB). Into mp4's mov_text an ass/ssa loses all its styling, a vtt its cue settings and every tag except <b>/<i>/<u> - voice, class,
    // lang, ruby (flattened into the text) and karaoke timestamps - and an srt or vtt its <font> tags and {\...} overrides ({\an8} positioning). A <b>, <i>
    // or <u> carrying a class keeps its style on 8.1.2 and loses only the class name, which styles nothing without the STYLE block flagged above - but a
    // WebVTT built-in colour class (VTT_COLOUR_CLASSES) colours the cue in every reader with no STYLE block, so that one is the colour lost, and named.
    // The tag names are matched with their case: ffmpeg's WebVTT decoder drops <I> or <B>, a class or not, and the style with it.
    // Over-reporting only keeps a sidecar that could have gone, so the scan is coarse - and linear, never a backtracking pattern, since a sidecar is
    // untrusted text up to SIDECAR_HASH_MAX. Returns the first loss for each target family, '' for none.
    const importLosses = (text, ext) => {
        let any = ''; let movText = '';
        if (ext === 'vtt') {
            for (const line of text.split(/\r\n|\r|\n/)) {
                const t = line.trim();
                if (t === 'STYLE' || t === 'REGION') { any = 'its STYLE/REGION block'; break; }
                const arrow = line.indexOf('-->');
                if (!movText && arrow >= 0 && line.slice(arrow + 3).trim().split(/\s+/).length > 1) movText = 'its cue positioning';
            }
            for (let p = text.indexOf('<'); !movText && p >= 0;) {
                const q = text.indexOf('>', p);
                if (q < 0) break;
                const [tag, ...classes] = text.slice(p + 1, q).trim().split('.');
                const colour = classes.find((c) => VTT_COLOUR_CLASSES.has(c.toLowerCase().replace(/^bg_/, '')));
                if (!/^\/?[biu]$/.test(tag) || classes.some((c) => !c || /\s/.test(c))) movText = 'its WebVTT voice, class, ruby or timing tags';
                else if (colour) movText = `the ${/^bg_/i.test(colour) ? 'background ' : ''}colour its WebVTT .${colour} class gives`;
                p = text.indexOf('<', q + 1);
            }
        }
        let mp4 = any || movText;
        if (!mp4) mp4 = ext === 'ass' ? 'its ASS styling' : ((/<font\b/i.test(text) || text.includes('{\\')) ? 'its font and positioning overrides' : '');
        if (!mp4 && cuesCutByOverlap(text)) mp4 = 'the timing of its overlapping cues';
        return { any, mp4 };
    };

    // An srt timing line's two stamps as srt_probe's sscanf reads them: h:m:s, then ',' or '.' and the milliseconds, each number optionally signed and led
    // by spaces.
    const SRT_PROBE_NUM = '[ \\t\\v\\f]*[+-]?\\d+';
    const SRT_PROBE_STAMP = `${SRT_PROBE_NUM}:${SRT_PROBE_NUM}:${SRT_PROBE_NUM}[,.]${SRT_PROBE_NUM}`;
    const SRT_PROBE_STAMPS = new RegExp(`^${SRT_PROBE_STAMP}[ \\t\\v\\f]*-->${SRT_PROBE_STAMP}`);
    // The format ffmpeg reads a loose sidecar as, by its CONTENT whatever its name, as its probes decide (libavformat 8.1): 'vtt' for WEBVTT after an
    // optional UTF-8 BOM, then a space, tab, line break, NUL or the end (webvtt_probe, on the raw bytes); on the text as ffmpegText decodes it, after any
    // line breaks, 'ass' for '[Script Info]' (ass_probe), and 'srt' for a line strtol reads as a number not below 0 and then one that starts with a digit
    // (after one optional '-') and holds ' --> ' between two stamps (srt_probe, reading a line at a time of at most 63 bytes, ff_subtitles_read_line); else
    // the extension's. Measured on 8.1.2, every shape ffmpeg opens agreeing but those another reader claims: an srt named .ass, .ssa or .vtt is read as
    // subrip, an ASS named .srt or .vtt as ass, a WebVTT named .ass as webvtt; an ASS led by [V4+ Styles], or a bare '[Script Info', went to the lrc reader,
    // whose probe and the other text formats' this leaves out.
    const sidecarKind = (buf, ext) => {
        if (/^(?:\xef\xbb\xbf)?WEBVTT(?:[ \t\r\n\0]|$)/.test(buf.toString('latin1', 0, 10))) return 'vtt';
        const b = Buffer.from(ffmpegText(buf, 'srt').text, 'utf8');
        let at = 0;
        while (b[at] === 0x0d || b[at] === 0x0a) at += 1;
        if (b.toString('latin1', at, at + 13) === '[Script Info]') return 'ass';
        const line = () => {
            const start = at;
            while (at - start < 63 && at < b.length && b[at] !== 0x0d && b[at] !== 0x0a) at += 1;
            const out = b.toString('latin1', start, at);
            if (at - start < 63 && at < b.length) at += 1;
            while (b[at] === 0x0d) at += 1;
            if (b[at] === 0x0a) at += 1;
            return out;
        };
        const num = /^[ \t\v\f]*([+-]?)0*(\d+)/.exec(line());
        const stamps = line();
        return num && !(num[1] === '-' && num[2] !== '0') && /^-?\d/.test(stamps) && stamps.includes(' --> ') && SRT_PROBE_STAMPS.test(stamps) ? 'srt' : ext;
    };
    // One read per sidecar answers every content question - hash identity (contentKey), its text apart from its timing (shiftedTrack), cue emptiness
    // (groupHasNoCues), what importing it would drop (importLosses), its text-cue count (deletionLoss), the format ffmpeg reads it as (sidecarKind), and
    // why ffmpeg cannot read it whole, '' when it can (ffmpegText, unreadableText) - every text verdict taken from the text as ffmpeg decodes it, so a
    // UTF-16 sidecar is judged by its words - mirroring embeddedTextHashes, whose read answers the first two for the embedded side. Memoised
    // per rel. null = unreadable or over the cap; each caller keeps its own failure direction (contentKey -> a unique never-merged key, groupHasNoCues ->
    // false = not provably empty). The size is checked FIRST: a name that merely parses as a sidecar says nothing about what is behind it, and a runaway
    // OCR dump or a mis-renamed file left as <video>.eng.srt would otherwise be pulled into the worker whole (the cap's why is at embeddedTextHashes).
    const sidecarContentMemo = new Map();
    const sidecarContent = (f) => {
        if (sidecarContentMemo.has(f.rel)) return sidecarContentMemo.get(f.rel);
        let out = null;
        try {
            const p = libPathOf(f.rel);
            const st = fs.statSync(p);
            if (st.isFile() && st.size <= SIDECAR_HASH_MAX) {
                const buf = fs.readFileSync(p);
                // Every verdict below reads the sidecar as the format ffmpeg reads it as, whatever its name: a WebVTT saved as .srt is read, counted and
                // round-tripped as one, an srt saved as .ass as an srt.
                const kind = f.bundle ? f.ext : sidecarKind(buf, f.ext);
                // A bundle is a container, not text: neither count means anything for it, and nothing reads them.
                const read = f.bundle ? { text: '', readable: true, whole: true } : ffmpegText(buf, kind);
                const legacy = 'is not UTF-8 text (a legacy character set such as Windows-1252?)';
                // Only a WebVTT reaches this with a UTF-16 mark (ffmpegText decodes any other's).
                const utf16 = (buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff);
                let unreadable = read.readable ? '' : (utf16 ? 'is UTF-16 text (ffmpeg reads a WebVTT file as UTF-8 alone)' : legacy);
                if (!unreadable && unreadableText(read.text)) {
                    unreadable = 'holds a NUL character (UTF-16 saved without its byte-order mark, or a damaged file?)';
                }
                const cues = textCueCount(read.text, kind);
                out = {
                    sha1: subTextHash(buf, kind),
                    timing: f.bundle ? null : timingApart(buf, kind),
                    // A WebVTT with no cue that shows text holds nothing: its empty cues go in as a track with nothing in it.
                    noCues: hasNoCues(read.text, kind) || (kind === 'vtt' && !cues),
                    loss: importLosses(read.text, kind),
                    cues,
                    kind,
                    emptyVttCues: kind === 'vtt' ? emptyVttCueCount(read.text) : 0,
                    // The cues an import into mp4 cuts short (cuesCutByOverlap) - none for an ass/ssa, which has no --> line.
                    cutByOverlap: f.bundle ? 0 : cuesCutByOverlap(read.text),
                    // A WebVTT <b>, <i> or <u> carrying a class: 7.1.4 took one out of a cue bound for mov_text, style and all (post-processing's keep).
                    classed: kind === 'vtt' && /<[biu]\.[^<>]*>/.test(read.text),
                    unreadable,
                    // What an mp4-family import refuses: the whole file must be UTF-8 there (the import's refusal has the why).
                    unreadableMp4: unreadable || (read.whole ? '' : legacy),
                };
            }
        } catch (e) { out = null; }
        sidecarContentMemo.set(f.rel, out);
        return out;
    };
    // The codec ffmpeg imports a loose sidecar as: the one its content reads as (sidecarKind), or its extension's when it cannot be read. parseSidecar
    // reports every ext it admits as one of TEXT_EXTS (see IMPORT_ONLY_EXTS), so the webvtt fallback only guards a future caller that reads a sidecar
    // without going through it.
    const sidecarCodec = (f) => EXT_TO_CODEC[sidecarContent(f)?.kind || f.ext] || 'webvtt';
    // Whether a sidecar's text still hashes to `was`, the hash a marker entry recorded for it at its import (an entry with none answers false).
    const sameAsRecorded = (f, was) => {
        const now = sidecarContent(f)?.sha1;
        return !!was && !!now && now.startsWith(was);
    };

    // Every loose text sidecar goes into Matroska through this filter, which drops zero-byte packets - the empty WebVTT cues, which show nothing - and
    // leaves every other byte alone: cue ids, settings and voice tags included. ffmpeg's Matroska muxer stores an empty cue as a block with nothing after
    // its id and settings lines (two bytes, 0a0a, when it has neither), and a reader older than FFmpeg 8.0 (commit a79720e1) - a player's or a media
    // server's - refuses that block and then skips the REST OF ITS CLUSTER on every stream read with it, the video and audio included. Measured on 7.1.4:
    // a 6 s file read whole gave 62 of 150 video and 110 of 260 audio packets, and the next -map 0 remux kept only those. 8.1.2 still writes the block
    // and reads it back whole, as a zero-byte packet, while 7.1.4 read 8.1.2's unfiltered import at 63 of 150. A cue of spaces or &nbsp; is not empty and
    // reads back fine. It goes on every text sidecar, not only a .vtt, because ffmpeg reads a file as WebVTT by its content (sidecarContent), whatever
    // it is called; the srt and ass readers make no zero-byte packet, so on them it changes nothing (byte-identical tracks, measured). Every Matroska
    // write also copies each webvtt track already in the file through it (commitPreset), which takes out a block an earlier import left - losslessly,
    // measured on 8.1.2 - and so keeps a track imported beside it readable to those readers; an extract copies a webvtt track out through it, so its
    // sidecar holds no such block either. mp4 converts to mov_text and needs nothing.
    const VTT_EMPTY_CUE_DROP = 'noise=drop=not(size)';

    // Source indices whose text decoded to no cues at all, filled in by embeddedTextHashes on the read it already makes. Only meaningful
    // once that call has returned, and every reader calls it first, so an unrun probe can never be mistaken for "no empty tracks".
    const embeddedEmptyIdx = new Set();
    // The same pass's cueSpan of every embedded text track it could read, keyed by source index: the yardstick existingSidecarVerdict holds a copy to.
    const embeddedSpan = new Map();
    // And the key of its cue TEXTS (cueTextKey): the yardstick a sidecar under any other spelling is held to (sameCueText, textDecides).
    const embeddedCues = new Map();
    // And its text apart from its timing (timingApart): what shiftedTrack holds a sidecar to.
    const embeddedTiming = new Map();
    // And its cue texts one by one (cueTexts): what existingSidecarVerdict holds a copy's to before calling it cut short (cueTimesFit).
    const embeddedTexts = new Map();
    // And the cue texts a viewer sees (untaggedCueKey): what goneSinceImport holds an unchanged sidecar to, and copyVerdict a copy an mp4 conversion re-wrote.
    const embeddedUntagged = new Map();

    // The CONTENT of every embedded text subtitle, as a sha1 keyed by source stream index - the only sound answer to "is this sidecar already in the file":
    // metadata cannot answer it in either direction (retitling changes every visible field while the text stays identical; two tracks can share language+title
    // with different text). One ffmpeg run extracts them all in a SINGLE pass through the same codec->format map the sidecars were written with. The bytes are
    // NOT directly comparable - ffmpeg re-serialises on the way out (CRLF folded, BOM dropped, cue numbers renumbered from 1), which is identical only for a
    // sidecar ffmpeg itself wrote - so every side hashes subTextForHash(), and a sidecar ffmpeg did not write is compared through its round trip
    // (sidecarRoundTripHash). Costs one sequential read (0.3s on an 885MB mkv), so callers only reach it with a real candidate - but stock settings DO arrive
    // here: the extract whenever a sidecar on disk is judged by its text, a styled subtitle is about to be bundled or enabled_checkmedia reads the tracks, the
    // import on the marker or deduplicate (default on), and post-processing under remove_source. An empty map means "asked, found nothing"; null means the
    // probe could not run, or decoded no track, which every caller must read as "cannot prove anything" and import - a redundant track is recoverable, a
    // dropped one is not. A track ffmpeg cannot decode fails the whole run: one with more than two thirds of its cues not UTF-8 exits 69 however few cues it
    // holds, the others still written whole (measured on 8.1.2: a 40-cue Shift-JIS ASS beside a 40- and a 4000-cue srt, and a 40-cue Windows-1251 srt
    // beside a 4000-cue one). So when the run fails over more than one track each is read again alone, and only a track that cannot be read alone goes
    // without a record - as any track that cannot be read, so the copy at its name keeps its old answer. That costs one more pass over the file for each
    // text track, on this failure alone: each read alone takes what the read of every track together does (measured on 8.1.2, a 4.2 GB Matroska file with
    // three text tracks: 21 s a pass over a network share, 1.4 s on a local SSD), so within the pass's one SUB_EXTRACT_TIMEOUT_MS every track is read
    // alone in a file of up to about 120 GB over that share, divided by one plus its number of text tracks.
    let embeddedHashCache;
    const embeddedTextHashes = (subs) => {
        if (embeddedHashCache !== undefined) return embeddedHashCache;
        embeddedHashCache = null;
        const target = String(file._id || file.file || libFilePath || '');
        const wanted = subs.filter((s) => isTextSub(s));
        // The two are NOT the same answer, and every caller acts on the difference (see the contract above): with no path there is nothing to read, so the
        // probe could not run; a readable file that simply holds no text subtitle stream IS a run, and its empty map is positive evidence that no text
        // sidecar is embedded here.
        if (!target) return embeddedHashCache;   // null - the probe could not run
        if (!wanted.length) { embeddedHashCache = new Map(); return embeddedHashCache; }
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subcmp_')); } catch (e) { return embeddedHashCache; }
        const outOf = (s) => path.join(dir, `s${s.index}.${TEXT_SUB[codecNameOf(s)].ext}`);
        const readAt = Date.now();
        // One ffmpeg run writing each of `tracks` to its own file, in what is left of SUB_EXTRACT_TIMEOUT_MS: every read of the pass shares that one ceiling,
        // and none starts once it is spent (Node reads a timeout of 0 as none, and refuses one below it). true when ffmpeg exited 0, false when it did not
        // exit 0, null when it ran out of time or never ran - neither of which a read alone can cure. Files rather than stdout: one run writing N outputs
        // is one pass over the container, where N stdout captures would be N passes - and a large ASS would sit against spawnSync's maxBuffer, reporting a
        // failure that never happened. ffmpeg's output is never read, so no flood of decode errors can fill a buffer and kill the run (measured on 8.1.2:
        // about 220 bytes for each cue it cannot decode - over 8 MiB from a 50000-cue Shift-JIS ASS).
        const readTracks = (tracks) => {
            // -fs is a per-OUTPUT byte cap, so it bounds this staging directory at write time rather than after the fact - see the SIDECAR_HASH_MAX comment
            // below for what it buys and why the ceiling sits one byte above the cap. A webvtt track is read through VTT_EMPTY_CUE_DROP, as every copy this
            // plugin writes of one is: an empty-cue block an earlier import left reads back whole on 8.1.2, as a timing line and blank lines that neither the
            // sidecar's round trip nor any track this plugin writes holds. awk-ffmpeg-test's cmdtest row text:read runs this argv on every node, held to it
            // by its mirror (render:text-read-argv).
            const args = ['-y', '-loglevel', 'error', '-i', target, ...tracks.flatMap((s) => ['-map', `0:${s.index}`, '-c:s', TEXT_SUB[codecNameOf(s)].enc,
                ...(codecNameOf(s) === 'webvtt' ? ['-bsf:s:0', VTT_EMPTY_CUE_DROP] : []), '-fs', String(SIDECAR_HASH_MAX + 1), outOf(s)])];
            const timeout = SUB_EXTRACT_TIMEOUT_MS - (Date.now() - readAt);
            const r = timeout > 0 ? spawnSync(ffmpegPathOf(otherArguments), args, { timeout, killSignal: 'SIGKILL', stdio: 'ignore' }) : { error: 'ETIMEDOUT' };
            return r.error ? null : r.status === 0;
        };
        const all = readTracks(wanted);
        const decoded = all ? wanted : (all === false && wanted.length > 1 ? wanted.filter((s) => readTracks([s])) : []);
        if (decoded.length) {
            const map = new Map();
            for (const s of decoded) {
                const idx = s.index; const out = outOf(s);
                try {
                    // SIDECAR_HASH_MAX, the ceiling sidecarContent applies to the sidecar half: identical bytes must not be refused as a file on disk and
                    // accepted as a stream inside a container. Matroska allows per-track zlib compression, so a small mkv can hold a very large subtitle: 8.76
                    // MB of container expanded to 314 MB of srt through jellyfin-ffmpeg 7.1.4, and reading it took Tdarr's own Node runtime from 43 MB RSS to
                    // 629 MB, the Buffer and its UTF-8 copy alive together; past that, Node's own limits throw into this catch as a silent "no hash", so
                    // uncapped the worst case was a ~2.5 GiB peak that then evaporates. A missing hash fails SAFE - dedupeEmbeddedSubs never
                    // drops a stream it cannot hash, contentConfirms never authorises an unlink it cannot prove - and real text subtitles are kilobytes (a
                    // heavily typeset ASS a few MB), so this refuses no genuine one. The per-output -fs above enforces it at WRITE time: an oversized track
                    // truncates its own file at the first chunk past the limit - strictly ABOVE the cap, so this test still rejects it - while the other
                    // outputs complete, the run still exits 0, and ffmpeg stops reading once every output has capped. Without that bound this test governs only
                    // what is READ, leaving the pass free to stage N x (whatever the container decodes to) in os.tmpdir() first.
                    if (fs.statSync(out).size > SIDECAR_HASH_MAX) continue;
                    const buf = fs.readFileSync(out);
                    const text = buf.toString('utf8');
                    const ext = path.extname(out).replace('.', '');
                    embeddedSpan.set(idx, cueSpan(text, ext));
                    embeddedCues.set(idx, cueTextKey(text, ext));
                    embeddedTiming.set(idx, timingApart(buf, ext));
                    embeddedTexts.set(idx, cueTexts(text, ext));
                    embeddedUntagged.set(idx, untaggedCueKey(text, ext));
                    // A track that decoded to no cues is EMPTY, not a duplicate. It gets no hash deliberately: every empty track would otherwise hash
                    // alike and be reported as a copy of the others, which describes the wrong problem and leaves one empty track standing.
                    if (hasNoCues(text, ext)) { embeddedEmptyIdx.add(idx); continue; }
                    map.set(idx, subTextHash(buf, path.extname(out)));
                } catch (e) {
                    /* a stream that could not be read simply has no hash, and matches nothing */
                }
            }
            embeddedHashCache = map;
        }
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return embeddedHashCache;
    };

    // The empty sample a codec writes between cues, by the codecs where every other packet is one cue: a mov_text gap is a 2-byte zero length (measured
    // on 8.1.2: 4 cues stored as 8 packets, 4 of them 2 bytes, decoded to 4 frames). eia_608 decodes many packets into one cue, so its count says nothing.
    // A codec missing here (eia_608, the legacy text formats, Matroska's plain 'text') is not counted, and its stream is extracted unchecked.
    const CUE_PACKET_EMPTY_BYTES = { subrip: 0, srt: 0, ass: 0, ssa: 0, webvtt: 0, mov_text: 2 };
    // How many cues of a subtitle stream ffmpeg cannot decode: { lost, cues } by source index, for the streams whose cues it would lose. A loose sidecar is
    // DECODED out of its stream, and the decoder drops a cue that is not UTF-8 text and still exits 0 - the sidecar comes out short and remove_source would
    // strip the only whole copy (measured on 8.1.2: a Windows-1252 srt muxed into mkv by -c copy holds 4 packets and decodes to 2). With more than two
    // thirds undecodable the extract run exits 69 and fails the job. One ffprobe pass decodes every subtitle stream and lists each packet's size: a
    // packet larger than its codec's empty sample is a cue that should decode. Memoised; an empty map when the probe cannot run, and the extract then goes
    // ahead unchecked, with a line saying so.
    let cueLossCache;
    const cueCounts = new Map();   // each listed stream's cue count (cueCount)
    const cueLoss = (index) => {
        if (cueLossCache === undefined) {
            cueLossCache = new Map();
            const probeBin = deriveFfprobePath(ffmpegPathOf(otherArguments));
            const target = String(file._id || file.file || libFilePath || '');
            const r = probeBin && target ? spawnSync(probeBin, ['-v', 'quiet', '-select_streams', 's', '-count_frames', '-show_entries',
                'stream=index,codec_name,nb_read_frames:packet=stream_index,size', '-of', 'csv=p=1', target],
            { encoding: 'utf8', timeout: SUB_EXTRACT_TIMEOUT_MS, maxBuffer: SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' }) : null;
            if (!r || r.error || r.status !== 0) {
                const why = !r ? 'no ffprobe beside ffmpeg' : r.error ? String(r.error.code || r.error.message) : `ffprobe exited ${r.status}`;
                response.infoLog += `☒Could not count the subtitles' cues (${why}) - extracting without checking that ffmpeg reads each one whole\n`;
            } else {
                // csv rows are 'packet,<index>,<size>', then 'stream,<index>,<codec>,<frames>'; a stream that decoded nothing reads N/A, and a trailing
                // field ffprobe adds for side data is ignored by position. Each index's packet sizes are kept until its codec arrives after them, and
                // counted against that codec's empty sample.
                const sizes = new Map();
                for (const row of String(r.stdout).split('\n')) {
                    const [kind, idx, a, b] = row.trim().split(',');
                    if (kind === 'packet') {
                        if (!sizes.has(idx)) sizes.set(idx, []);
                        sizes.get(idx).push(Number(a));
                    } else if (kind === 'stream' && Object.prototype.hasOwnProperty.call(CUE_PACKET_EMPTY_BYTES, a)) {
                        const cues = (sizes.get(idx) || []).filter((n) => n > CUE_PACKET_EMPTY_BYTES[a]).length;
                        cueCounts.set(Number(idx), cues);
                        const read = Number(b) || 0;
                        if (read < cues) cueLossCache.set(Number(idx), { lost: cues - read, cues });
                    }
                }
            }
        }
        return cueLossCache.get(index) || null;
    };
    // The same listing's count of a stream's cues - its packets larger than its codec's empty sample - or null when the probe could not run or listed no
    // such stream. It counts what the demuxer reads, so a track whose text ffmpeg cannot decode does not stop it (measured on 8.1.2: an event-less ASS
    // beside a Windows-1252 srt, listed with no packet by an ffprobe that exits 0, where the text read of every track exits 69).
    const cueCount = (index) => { cueLoss(index); return cueCounts.has(index) ? cueCounts.get(index) : null; };

    // A sidecar's identity as the IMPORT will store it: the sidecar alone, muxed into the target's container the way the import mux does it (copied into
    // Matroska, converted to mov_text for mp4) and extracted back through TEXT_SUB like every embedded track. Its own text cannot stand in for that: ffmpeg
    // re-serialises far more than subTextForHash undoes - trimmed spaces, sorted cues, rewritten timestamps, a dropped vtt header, ass Comment lines moved,
    // every vtt/ass into mp4 back as srt - and each mismatch made the import add the same subtitle as one more track every cycle, never deleting the
    // sidecar. Re-serialised by ffmpeg itself, the two sides match by construction: on jellyfin-ffmpeg 8.1.2 this matched the real import's embedded copy
    // on all 68 shapes tried (34 srt/vtt/ass/ssa sidecars x mkv/mp4). The container step is required - decoding and re-encoding with none differed for
    // mov_text on 10 of the 34. Two short ffmpeg runs, memoised per target; null when either fails, and callers then have the sidecar's own text alone.
    // roundTripCues keeps, per target, how many text-bearing cues came back (textCueCount), for deletionLoss, and roundTripTiming what came back apart from
    // its timing (timingApart), for shiftedTrack, and roundTripUntagged its cue texts without their tags (untaggedCueKey), for goneSinceImport. Into
    // Matroska the sidecar is copied through VTT_EMPTY_CUE_DROP, as the import copies it.
    // roundTripRefused keeps the targets whose mux ffmpeg ran and refused (sidecarMuxRefused).
    const roundTripMemo = new Map(); const roundTripCues = new Map(); const roundTripTiming = new Map(); const roundTripUntagged = new Map();
    const roundTripRefused = new Set();
    const sidecarRoundTripHash = (f, mp4) => {
        const key = `${mp4 ? 'mp4' : 'mkv'}|${f.rel}`;
        if (roundTripMemo.has(key)) return roundTripMemo.get(key);
        roundTripMemo.set(key, null);
        // An archive is not text, and a sidecar sidecarContent could not read (gone, or over the cap) is never handed to ffmpeg either. Read back as the
        // codec ffmpeg imports it as (sidecarCodec).
        const enc = !f.bundle && sidecarContent(f) ? TEXT_SUB[mp4 ? 'mov_text' : sidecarCodec(f)] : null;
        if (!enc) return null;
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subrt_')); } catch (e) { return null; }
        const ff = (args) => spawnSync(ffmpegPathOf(otherArguments), ['-y', '-loglevel', 'error', ...args],
            { encoding: 'utf8', timeout: SUB_EXTRACT_TIMEOUT_MS, maxBuffer: SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' });
        const mux = path.join(dir, mp4 ? 'rt.mp4' : 'rt.mkv');
        const out = path.join(dir, `rt.${enc.ext}`);
        try {
            let r = ff(['-sub_charenc', 'UTF-8', '-i', libPathOf(f.rel), '-map', '0:0', '-c:s', mp4 ? 'mov_text' : 'copy',
                ...(mp4 ? [] : ['-bsf:s:0', VTT_EMPTY_CUE_DROP]), '-f', mp4 ? 'mp4' : 'matroska', mux]);
            if (!r.error && typeof r.status === 'number' && r.status !== 0) roundTripRefused.add(key);
            if (!r.error && r.status === 0) r = ff(['-i', mux, '-map', '0:s:0', '-c:s', enc.enc, '-fs', String(SIDECAR_HASH_MAX + 1), out]);
            if (!r.error && r.status === 0 && fs.statSync(out).size <= SIDECAR_HASH_MAX) {
                const back = fs.readFileSync(out);
                roundTripMemo.set(key, subTextHash(back, path.extname(out)));
                roundTripCues.set(key, textCueCount(back.toString('utf8'), enc.ext));
                roundTripTiming.set(key, timingApart(back, enc.ext));
                roundTripUntagged.set(key, untaggedCueKey(back.toString('utf8'), enc.ext));
            }
        } catch (e) { /* no round-trip identity - callers fall back to the sidecar's own text */ }
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return roundTripMemo.get(key);
    };
    // Whether ffmpeg ran the round trip's mux - the import's own mux of this sidecar, alone - and refused it, so importing it would fail the whole run: a
    // file none of ffmpeg's subtitle readers opens (measured on 8.1.2, exit 183: a 0-byte or blank srt, a 0-byte ass, an srt whose cues have no numbers),
    // or into mp4 a cue that ends before it starts - alone, last, or before one that starts earlier (exit 234; one mid-file muxes, as into Matroska any
    // does). A round trip that could not be made (no temp dir, a spawn error or timeout, a bundle) refuses nothing.
    const sidecarMuxRefused = (f, mp4) => {
        sidecarRoundTripHash(f, mp4);
        return roundTripRefused.has(`${mp4 ? 'mp4' : 'mkv'}|${f.rel}`);
    };
    // A styled bundle's identity: the ASS inside it, read out the way embeddedTextHashes reads every embedded ass track, at the times the bundle stores
    // (readBundleSubtitle). Import copies those packets in unchanged at those times (-map k:s:0, -c copy, -itsoffset at the start ffmpeg reads), so the
    // bundle and its imported track hash alike by construction - the content test a bundle never had, which left its NAME as the only evidence: a bundle
    // whose subtitle carries a title the name does not spell (clean_and_remux's export writes no title token), or one with no fonts at all, never matched
    // its own imported track and was added again on every pass. The same run lists the bundle's font attachments by codec from ffmpeg's input listing
    // ("Stream #0:1: Attachment: ttf", measured on 8.1.2), so a deletion knows whether the file must hold fonts for nothing to be lost and an import's
    // Expected results show the fonts it restores. Memoised per rel with the read-out's state (readBundleSubtitle); null when the run fails, and callers
    // then fall back to the name (metadataMatchesEmbedded).
    const bundleMemo = new Map();
    const bundleContent = (f) => {
        if (bundleMemo.has(f.rel)) return bundleMemo.get(f.rel).content;
        const memo = { state: 'unknown', content: null };
        bundleMemo.set(f.rel, memo);
        if (!f.bundle || !sidecarContent(f)) return null;   // gone, or over the cap
        const b = readBundleSubtitle(libPathOf(f.rel));
        Object.assign(memo, { read: true, state: b.state, opened: !!b.opened, start: b.start });
        if (b.state !== 'ok') return null;   // no content identity - callers fall back to the name
        const text = b.buf.toString('utf8');
        // What existingSidecarVerdict judges it on (subtitleRecord; its timing apart is also what goneSinceImport finds an earlier import's track by), and
        // its fonts. A subtitle with no cues gets no hash, exactly as embeddedTextHashes gives an empty track none - the name decides for it, as before.
        const rec = subtitleRecord(b.buf, 'ass');
        memo.content = { ...rec, sha1: hasNoCues(text, 'ass') ? null : rec.sha1, fonts: b.fonts };
        return memo.content;
    };
    // The start ffmpeg reads off a bundle (readBundleSubtitle's), which its import adds back: from bundleContent's read, or read now for a bundle that one
    // passes over (over SIDECAR_HASH_MAX with its fonts). undefined when ffmpeg could not be run on it.
    const bundleStart = (f) => {
        bundleContent(f);
        const memo = bundleMemo.get(f.rel);
        if (!memo.read) Object.assign(memo, { read: true, start: readBundleSubtitle(libPathOf(f.rel)).start });
        return memo.start;
    };
    // Whether ffmpeg ran on a bundle and could not read it out - what an interrupted export leaves, and what fails an import's whole mux (exit 183 on a
    // 0-byte bundle, 251 on one cut off after its header, measured on 8.1.2). The same read as bundleContent's.
    const bundleUnreadable = (f) => { bundleContent(f); return bundleMemo.get(f.rel).state === 'unreadable'; };
    // Is this bundle's subtitle one of these embedded text hashes? true / false, or null when the bundle could not be read out.
    const bundleInFile = (f, hashes) => {
        const b = bundleContent(f);
        return b && b.sha1 ? new Set(hashes).has(b.sha1) : null;
    };
    // Each attachment in file p, in stream order (the order ffmpeg's -map N:t:i counts), as { hash, name, codec, mime }: the hash ffprobe gives its data -
    // an attachment's bytes, which a bundle extracted from a file carries unchanged (measured on 8.1.2: one hash in the video and in its bundle, for a
    // font under font/ttf, which ffmpeg names no codec, and under application/x-truetype-font alike) - its file name, for a line, and the codec and
    // mimetype ffprobe reads, which a copy keeps. An attachment with no data has no hash. Memoised per path; null when the probe could not run.
    const attachmentHashMemo = new Map();
    const attachmentHashes = (p) => {
        if (attachmentHashMemo.has(p)) return attachmentHashMemo.get(p);
        const probeBin = deriveFfprobePath(ffmpegPathOf(otherArguments));
        const r = probeBin && p ? spawnSync(probeBin, ['-v', 'error', '-select_streams', 't', '-show_data_hash', 'sha256', '-show_entries',
            'stream=codec_name,extradata_hash:stream_tags=filename,mimetype', '-of', 'json', p], { encoding: 'utf8', timeout: SUB_EXTRACT_TIMEOUT_MS,
            maxBuffer: SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' }) : null;
        let out = null;
        try {
            if (r && !r.error && r.status === 0) {
                out = (JSON.parse(r.stdout).streams || []).map((s) => ({ hash: s.extradata_hash || '', name: getTagCI(s.tags, 'filename') || '',
                    codec: s.codec_name || '', mime: getTagCI(s.tags, 'mimetype') || '' }));
            }
        } catch (e) { out = null; }
        attachmentHashMemo.set(p, out);
        return out;
    };
    // The attachments bundle f carries - its fonts - that the file being judged does not hold byte for byte, each with its place among the bundle's
    // attachments (i): [] when it holds them all or the bundle carries none (one with no data loses nothing), null when they cannot be compared - either
    // side unread, or ffprobe hashing another number of attachments than the bundle's read listed.
    const fontsLacking = (f) => {
        const fonts = bundleContent(f)?.fonts;
        if (!fonts) return null;
        if (!fonts.length) return [];
        const own = attachmentHashes(libPathOf(f.rel)); const held = attachmentHashes(String(file._id || file.file || libFilePath || ''));
        if (!own || !held || own.length !== fonts.length) return null;
        return own.map((a, i) => ({ ...a, i })).filter((a) => a.hash && !held.some((x) => x.hash === a.hash));
    };
    // Whether the file holds every font the bundle carries (fontsLacking): extracted with remove_source=true, a bundle is the only copy of its fonts, so its
    // subtitle alone never makes it a copy of what the file holds, nor lets post-processing delete it.
    const bundleFontsInFile = (f) => fontsLacking(f)?.length === 0;
    // How a line names fonts: by their file names, else by how many.
    const fontWords = (list) => (list.every((a) => a.name) ? `font${list.length > 1 ? 's' : ''} ${list.map((a) => logSafe(a.name)).join(', ')}`
        : `${list.length} font${list.length > 1 ? 's' : ''}`);
    // Which of a sidecar's two identities one of these embedded hashes carries: 'text' (its own text - the file holds it whole) or 'roundtrip' (what the
    // import stores - the file holds what ffmpeg KEPT of it), else null. The own-text test runs first and costs nothing; the round trip only on a miss.
    const sidecarMatch = (f, mp4, hashes) => {
        const set = new Set(hashes);
        const own = sidecarContent(f)?.sha1;
        if (own && set.has(own)) return 'text';
        const rt = sidecarRoundTripHash(f, mp4);
        return rt && set.has(rt) ? 'roundtrip' : null;
    };
    // A user's re-time of SHIFT_MAX_MS or less reads exactly as a container conversion's move (subtitle cue span section), so a sidecar is deleted on this
    // match only where the file's own audio delay is the shift and the sidecar is the text this plugin imported (delayMoved). SHIFT_ROUNDING_MS is how far
    // one cue's shift may differ from another's: one millisecond, the unit srt and vtt print a stamp in - the rounding itself measured 0 on every cue of
    // mp4 -> mkv, mkv -> mp4 and mp4 -> mkv -> mp4 conversions, cue times with sub-millisecond parts and frame-aligned ones included. ASS prints
    // centiseconds, so there it allows no spread at all: a CodecDelay moves every cue of a sidecar imported at its own times by one amount (aac's 21 ms
    // reads 20), and a centisecond more on one Dialogue is a nudge by hand.
    const SHIFT_ROUNDING_MS = 1;
    // How a line names a shifted match's shift ('' for none: a stamp spelled another way moves nothing).
    const shiftWords = (shift) => (shift ? ` with every cue ${Math.abs(shift)} ms ${shift < 0 ? 'earlier' : 'later'}` : '');
    // The track (source index) of `hashes` that holds this sidecar with its timing moved: its text apart from its timing (timingApart) is the track's - its
    // own text's or, on a miss, the round trip's (sidecarMatch) - and every cue's start and end lie within SHIFT_ROUNDING_MS of one shift of at most
    // SHIFT_MAX_MS. { index, shift, how } - the shift in milliseconds, the track's cue time less the sidecar's, and the side that matched ('text', its own;
    // 'roundtrip'), as sidecarMatch names them; null when no track does. Of two such tracks the one with the smaller shift is taken (the first on a tie):
    // the nearer is the likelier conversion of the sidecar's own track.
    const shiftedTrack = (f, mp4, hashes) => {
        sidecarRoundTripHash(f, mp4);
        const sides = [[sidecarContent(f)?.timing, 'text'], [roundTripTiming.get(`${mp4 ? 'mp4' : 'mkv'}|${f.rel}`), 'roundtrip']]
            .filter(([x]) => x && x.times.length);
        let best = null;
        for (const [index] of hashes) {
            const t = embeddedTiming.get(index);
            for (const [s, how] of sides) {
                if (!t || t.key !== s.key || t.times.length !== s.times.length) continue;
                let lo = Infinity; let hi = -Infinity;
                s.times.forEach(([a, b], i) => { for (const d of [t.times[i][0] - a, t.times[i][1] - b]) { lo = Math.min(lo, d); hi = Math.max(hi, d); } });
                const shift = t.times[0][0] - s.times[0][0];
                const fits = hi - lo <= SHIFT_ROUNDING_MS && Math.max(-lo, hi) <= SHIFT_MAX_MS;
                if (fits && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { index, shift, how };
            }
        }
        return best;
    };
    // The delays, in whole milliseconds, an audio stream of the file being judged starts with: its start (ffprobe's start_time, else mediaInfo's Delay, in
    // seconds) and its encoder's padding (initial_padding samples at sample_rate). The ffmpeg command line takes a file's start off every packet, so on 8.1.2
    // a 7.1.4-written Matroska file whose audio ffmpeg encoded reads every cue that much early - both probes report aac 0.021, ac3 0.005, opus 0.007, pcm 0.
    // A write by 8.1.2 bakes that in: the file it writes starts at 0 with every cue stored that much earlier, and only the padding still names the delay
    // (measured, -c copy: start 0, padding 1024, 256 and 312 at 48 kHz - 21, 5 and 7 ms - and each first cue 21, 5 and 7 ms early).
    const audioDelaysMs = (streamList) => streamList.filter((s) => codecTypeOf(s) === 'audio').flatMap((s) => {
        const ff = Number.parseFloat(s.start_time);
        const start = Number.isFinite(ff) ? ff : Number.parseFloat(mediaInfoFor(s)?.Delay);
        const padding = Number(s.initial_padding) / Number(s.sample_rate);
        return [start, padding].filter((sec) => Number.isFinite(sec) && sec > 0).map((sec) => Math.round(sec * 1000));
    });
    // Whether sidecar f's `shift` (shiftedTrack's: the track's cue time less the sidecar's) is what one of those delays does to its cues, so that the match
    // may delete it: every cue the delay earlier, within SHIFT_ROUNDING_MS. An ASS track read out of Matroska prints centiseconds: each cue time less the
    // delay, rounded half up, so a sidecar at its own centisecond times reads aac's 21 ms as 20, ac3's 5 as 0 and opus's 7 as 10 (all three measured). A
    // shift of 0 moves nothing. Any other shift - one no audio delay in the file explains - is a re-time, and never deletes.
    const delayMoved = (f, shift, streamList, mp4) => {
        const ass = !mp4 && sidecarContent(f)?.kind === 'ass';
        return shift === 0 || audioDelaysMs(streamList).some((d) => (ass ? shift === Math.floor((5 - d) / 10) * 10 : Math.abs(shift + d) <= SHIFT_ROUNDING_MS));
    };
    // The track of `indices` that holds bundle f's subtitle with every cue earlier by the start ffmpeg reads off the bundle (bundleStart), to the
    // centisecond ASS stores: what an import that did not add that start back left, the bundle's first cue at 0 (measured on 8.1.2: 1.8 s early). A
    // bundle ffmpeg reads no start off went in where it stores its cues, so a track holding one at other times - an audio delay's, read so - is not this,
    // nor is any other offset. { index, shift } - the shift in ms, the track's cue time less the bundle's - or null.
    const earlyImportOf = (f, indices) => {
        const t = bundleContent(f)?.timing; const start = Math.round((bundleStart(f) || 0) * 1000);
        if (!t || !t.times.length || start <= 0) return null;
        for (const index of indices) {
            const e = embeddedTiming.get(index);
            if (!e || e.key !== t.key || e.times.length !== t.times.length) continue;
            let lo = Infinity; let hi = -Infinity;
            t.times.forEach(([a, b], i) => { for (const d of [e.times[i][0] - a, e.times[i][1] - b]) { lo = Math.min(lo, d); hi = Math.max(hi, d); } });
            if (hi - lo <= 10 && lo < 0 && Math.abs(lo + start) <= 10) return { index, shift: lo };
        }
        return null;
    };
    // How a line names that offset, in seconds.
    const earlyWords = (early) => `${+(Math.abs(early.shift) / 1000).toFixed(3)} s`;
    // remove_source deletes a sidecar only when nothing is lost by it. A 'text' match proves the file holds the whole subtitle; a 'roundtrip' match only
    // that it holds what the import kept, so a sidecar the import strips stays, and this names what deleting it would cost ('' = safe to delete). The
    // round trip reads the sidecar as the import does, so a cue ffmpeg cannot read is missing from both sides of that match - the count of text-bearing
    // cues is what shows it. Measured on 8.1.2, each short on both sides: a Windows-1252 cue (into mkv and mp4) and every cue after a NUL.
    // A role the name gives that no track holding its text shows (`holders`) - by a flag, or by its words in a title or tag - is gone with the sidecar,
    // whatever the container: a .mov stores no role flag (readBackDispositions), and a file converted out of one keeps none it lost there (measured: a
    // .mov import kept its .sdh sidecar, and once clean_and_remux moved the file to mkv, post-processing deleted it). So it is named as a loss too, and
    // the sidecar stays. 'original' is not kept for: no mp4-family output stores it, so its loss is said where the sidecar goes (originalLostLine).
    const ROLE_SHOWN = { forced: (s) => hasDisposition(s, 'forced'), sdh: isSdh, commentary: isCommentary, descriptive: isDescriptive,
        visual_impaired: isDescriptive };
    const tokensOf = (f) => [...(f.dispTokens || []), ...(f.extraTokens || [])];
    // The roles a sidecar's name gives: its flag tokens, and each role its title gives - extract writes no token for a role a title gives (dispTokensOf), so
    // read by its tokens alone 'English SDH' gave none, and once remove_sub_sdh took its track that sidecar was deleted beside a same-text 'English Forced'.
    const nameRoles = (f) => [...new Set([...tokensOf(f), ...DISPOSITIONS.filter((d) => titleGives(f.title, d)).map((d) => d.token)])];
    // The roles a sidecar's name gives that no track holding its text shows (`holders`), by a flag or by its words (ROLE_SHOWN).
    const rolesUnshown = (f, holders) => (holders.length ? nameRoles(f).filter((t) => ROLE_SHOWN[t] && !holders.some(ROLE_SHOWN[t])) : []);
    // The tokens whose flags the output stores, written together on one subtitle and read back as readBackDispositions has them - none in a .mov, in a
    // .webm forced and one of sdh (as captions, dispFfOf) and descriptive, in an mp4 all but original - and the words for the ones it does not.
    const storedTokens = (tokens) => {
        const back = readBackDispositions(dstContainer, [{ codec_type: 'subtitle', disposition: Object.fromEntries(tokens.map((t) => [dispFfOf(t), 1])) }],
            true)[0].disposition;
        return tokens.filter((t) => back[dispFfOf(t)] === 1);
    };
    const unstoredText = (tokens) => ({ mov: '.mov stores no role flag', webm: '.webm keeps only forced and one of sdh and descriptive' }[dstContainer]
        || `.${dstContainer} stores no ${tokens.join(' or ')} flag`);
    // `settled`: roles said by a line of their own (keptByEmbeddedLine), left out here; `named`: the sidecar whose own name the roles are read from, one
    // member of an identical-text group (the cues are the group's).
    const deletionLoss = (f, how, mp4, holders = [], settled = [], named = f) => {
        const roles = rolesUnshown(named, holders).filter((t) => !settled.includes(t));
        if (roles.length) {
            const stored = storedTokens(nameRoles(named));
            const unstored = roles.filter((t) => !stored.includes(t));
            return `its ${roles.join(' and ')} role${roles.length > 1 ? 's' : ''} (${unstored.length ? unstoredText(unstored)
                : 'no track holding its text shows it'})`;
        }
        const own = sidecarContent(f);
        if (how === 'roundtrip') {
            const kept = roundTripCues.get(`${mp4 ? 'mp4' : 'mkv'}|${f.rel}`);
            if (own?.loss?.[mp4 ? 'mp4' : 'any']) return own.loss[mp4 ? 'mp4' : 'any'];
            if (own && kept < own.cues) return `${own.cues - kept} of its ${own.cues} cues`;
        }
        return '';
    };
    // `imported`: false for a role a sidecar already in the file names, which the track may never have had (a flag cleared after the extract, a
    // sidecar named by hand), so no import lost it.
    const keepForLossLine = (rel, loss, imported = true, later = '') => `☒[remove_source=true] Keeping ${logSafe(rel)}: its text is in the file, but ${
        imported ? 'importing it dropped' : 'not'} ${loss} - delete it yourself if you do not need that${later}\n`;
    // What a keep line names of a name the import does not apply (the import's `unapplied`): its title, its language, and the roles the title does not give.
    const unappliedWords = (u) => {
        const rest = u.roles.filter((t) => !DISPOSITIONS.some((d) => d.token === t && titleGives(u.title, d)));
        const parts = [u.title && `title '${logSafe(u.title)}'`, u.lang && `language ${logSafe(u.lang)}`,
            rest.length && `${rest.join(' and ')} role${rest.length > 1 ? 's' : ''}`].filter(Boolean);
        const many = parts.length > 1 || rest.length > 1;
        return { what: `the ${parts.join(' and ')}`, lives: many ? 'live' : 'lives', them: many ? 'them' : 'it' };
    };
    const SDH_REMOVED_WORDS = ", and clean_and_remux's remove_sub_sdh=all would then remove it";
    // A sidecar already in the file whose name gives what no track holding its text shows: under method_import_metadata=embedded the track keeps its own by
    // choice, so that lives only in the name - the setting's outcome, not a loss. `advise`: method_import_metadata=sidecar would write it onto the track;
    // where that gives a track without it the sdh role (`sdh`), the line says what follows rather than offer it (followed, the plain twin of a removed SDH
    // track was flagged SDH, then removed by remove_sub_sdh=all).
    const keptByEmbeddedLine = (at, rel, u, advise, sdh) => {
        const { what, lives, them } = unappliedWords(u);
        return `☑${streamTag(at)}[method_import_metadata=embedded] Keeping ${logSafe(rel)}: its text is in the file, but the track keeps its own ${
            u.title || u.lang ? 'metadata' : 'roles'}, so ${what} its name gives ${lives} only there -${
            advise && !sdh ? ` set method_import_metadata=sidecar to put ${them} on the track, or` : ''} rename or delete the sidecar to drop ${them}${
            advise && sdh ? `; method_import_metadata=sidecar would give the track ${what}${SDH_REMOVED_WORDS}` : ''}\n`;
    };
    const plural = (n, one, many) => (n > 1 ? many : one);
    const roleWords = (roles) => `the ${roles.join(' and ')} role${plural(roles.length, '', 's')}`;
    // The role words for a set of disposition flags: a role's token where DISPOSITIONS has one (hearing_impaired and captions are both sdh), else the flag.
    const flagRoles = (flags) => [...new Set([...flags].filter((fl) => fl !== 'default')
        .map((fl) => (DISPOSITIONS.find((d) => d.flags.includes(fl)) || { token: fl }).token))];
    // A track the names speaking next would retag (a landing's `on`), named where it is not the one the line is said of: `self`, how the line names that one.
    const landTrack = (p, self) => (p.on === null ? self : `s${p.on}`);
    const landTracks = (land, self) => land.each.map((p) => landTrack(p, self)).join(' and ');
    // What deleting the sidecars a track takes its name from (`by`) does, from `land` (in the import): the names that speak once they are gone (next) and,
    // on each track they would retag (each), what their retune writes - a title, roles gained, roles lost. Offered as a plain choice, it led straight to
    // the loss (measured: the plain twin of a removed SDH track flagged SDH, then removed by remove_sub_sdh=all; a .forced name's retune took an SDH
    // track's flag off).
    const landWords = (by, land, later = false) => {
        const each = land.each.filter((p) => p.title || p.gained.length || p.lost.length);
        const says = each.map((p) => {
            const gives = [p.title && `the title '${logSafe(p.title)}'`, p.gained.length && roleWords(p.gained)].filter(Boolean);
            const on = landTrack(p, 'this track');
            return !gives.length ? `takes ${roleWords(p.lost)} off ${on}` : `gives ${on} ${gives.join(' and ')}${p.lost.length ? `, in place of its ${
                p.lost.join(' and ')} role${plural(p.lost.length, '', 's')}` : ''}`;
        });
        const sdh = each.filter((p) => p.gained.includes('sdh'));
        return `deleting ${by} instead${later ? ', once the file is moved to Matroska,' : ''} ${says.join(', and ')}${!sdh.length ? ''
            : `${each.length === 1 ? SDH_REMOVED_WORDS : `, and clean_and_remux's remove_sub_sdh=all would then remove ${sdh.map((p) => landTrack(p,
                'this track')).join(' and ')}`}${later ? laterRest(land.rest) : ''}`}`;
    };
    const roleChange = (land) => !!land && land.each.some((p) => p.gained.length > 0 || p.lost.length > 0);
    // Whether the names speaking next would write anything (in the mp4 family an 'English SDH' name writes nothing on a plain track): where they would not,
    // no line offers deleting the speakers to apply or retag anything.
    const landWrites = (land) => !!land && land.each.some((p) => !p.same);
    // In the mp4 family a name whose only role its title gives writes nothing, so a landing there can write nothing yet change a role once the file is
    // moved to Matroska (`later`, retagOf read as Matroska): deleting the plain twin's sidecar then left an 'English CC' name to retitle that twin, and
    // remove_sub_sdh=all took it (measured), so the mp4 lines say that move's landing where their own writes nothing and it gains the sdh role. It gains that
    // role only by the title it writes: it reads the names as the mp4 landing does but for the title (and MP4_PAIRED_FLAGS, which only take a flag away), and
    // where the mp4 landing writes nothing the track already has every flag they give.
    const laterLand = (land) => (land && !landWrites(land) && land.later?.some((p) => p.gained.includes('sdh')) ? { ...land, each: land.later } : null);
    // What the move can take after that twin: it can shift the subtitle's cues (by an mp4's audio priming), and the import, matching the name only as
    // shifted, then records it nowhere - so it retitles each twin that moves up into the removed one's place, then imports its own copy, and
    // remove_sub_sdh=all takes each. Measured on 8.1.2 (the ML2 shape, the plain or forced sidecar deleted, then moved): with aac or ac3 audio every track of
    // the text went; with opus or no audio nothing shifted, the import recorded the name after the first retag and the other twins stayed. No probe tells
    // the two apart (ffprobe reads an mp4's aac with no start or padding), so where other twins remain the tail says the move can leave no track of the text;
    // where the twin is the text's only track, its loss leaves none. `rest`: the other tracks holding the text, each named as one the move can take.
    const laterRest = (rest) => (rest?.length ? `, and can then take ${rest.length > 1 ? `${rest.slice(0, -1).map((i) => `s${i}`).join(', ')} and `
        : ''}s${rest[rest.length - 1]} the same way once ${plural(rest.length, 'it moves', 'they move')} up, which can leave no track of the text`
        : ', leaving no track of the text');
    // A lone name's keep line (laterLoss) reads its title alone, as a token's role is the track's own in the mp4 family as in Matroska.
    const titleSdh = (t) => !!t && DISPOSITIONS.some((d) => d.token === 'sdh' && titleGives(t, d));
    // Under method_import_metadata=sidecar, a sidecar of the track whose name does not speak for it (`speakers` do): an earlier name beside the current one,
    // one whose own track has left the file, or an apart group's other member. What its name gives lives only there, and it stays. `land`: what deleting
    // the speakers does instead, said by landWords wherever that changes a role (said only as 'lets X retag the track', a role remove_sub_sdh=all then
    // took went unsaid), else where rel would not then speak, whose names would.
    const unspokenLine = (at, rel, u, speakers, land) => {
        const { what, lives, them } = unappliedWords(u); const by = speakers.map((x) => logSafe(x)).join(', ');
        const nextBy = land ? land.next.map((x) => logSafe(x)).join(', ') : '';
        const drop = `delete ${logSafe(rel)} to drop ${them}`;
        const later = laterLand(land);
        const remedy = roleChange(land) ? `${drop}; ${landWords(by, land)}` : later ? `${drop}; ${landWords(by, later, true)}`
            : land && !landWrites(land) ? drop
            : land && !land.next.includes(rel) ? `${drop}; deleting ${by} instead lets ${nextBy} retag ${landTracks(land, 'the track')}`
                : `delete ${by} to apply ${them}, or ${logSafe(rel)} to drop ${them}`;
        return `☑${streamTag(at)}[method_import_metadata=sidecar] Not retagging the track from ${logSafe(rel)}: it takes its name from ${by}, so ${what} that`
            + ` name gives ${lives} only there - ${remedy}\n`;
    };
    // Under remove_source=true, the sidecars the track takes its name from (`speakers`), kept while the names they silence (`quiet`) stay on disk. Under
    // method_import_metadata=embedded the track keeps its own metadata whichever name is there, so deleting the speakers retags nothing - but it leaves the
    // silenced names to speak alone, whose own line then offers 'sidecar' (keptByEmbeddedLine), so a role change that would make is said there too.
    const silencingLine = (at, speakers, quiet, land) => {
        const by = speakers.map((x) => logSafe(x)).join(', '); const hush = quiet.map((x) => logSafe(x)).join(', '); const many = speakers.length > 1;
        const them = plural(speakers.length, 'it', 'them');
        const why = metadataMode === 'embedded' ? `the track answers to ${plural(speakers.length, 'its name', 'their names')}, not to ${hush}`
            : `the track takes its name from ${them}, not from ${hush}`;
        const nextBy = land ? land.next.map((x) => logSafe(x)).join(', ') : '';
        const plain = landWrites(land) ? `, or ${by} to let ${nextBy} retag ${landTracks(land, 'the track')}` : '';
        const mode = metadataMode === 'embedded' ? 'under method_import_metadata=sidecar ' : ''; const later = laterLand(land);
        const rest = roleChange(land) ? `, but ${mode}${landWords(by, land)}` : later ? `, but ${mode}${landWords(by, later, true)}`
            : metadataMode === 'embedded' ? '' : plain;
        return `☑${streamTag(at)}[remove_source=true] Keeping ${by} although ${many ? 'their' : 'its'} text is in the file - ${why}; delete ${hush} to let ${
            them} go${rest}\n`;
    };
    // Under remove_source=true, a sidecar of the text kept while names of it that say nothing for any track (`quiet`) stay on disk: a moved twin's (`moved`),
    // whose index shows the move, or any other, kept so a later shift of the tracks cannot leave them speaking. `twins`: the tracks now at the quiet names'
    // own indices, which a moved twin's line names (with none there, it is said as any other's). `land`: what deleting this sidecar first does - `freed`,
    // the quiet names it lets speak, none where another sidecar still shows the move (with two twins at the removed indices, deleting the forced twin's
    // first retagged nothing, measured); `retags`, what they write on each twin at their indices (the import's retagOf; `later`, in the mp4 family where a
    // name whose only role its title gives writes nothing, what a move to Matroska makes them write - followed there, the twin was retitled and
    // removed once the file was mkv, measured); and `exposed`, the twin this sidecar names where the removal those retags lead to leaves it to the same
    // names (`all`: no twin of the text left) - beside two removed SDH tracks, deleting the forced twin's sidecar lost the plain twin, then the forced one,
    // and the file kept no subtitle of the text (measured).
    const showsLine = (at, rel, quiet, moved, twins, land) => {
        const hush = quiet.map((x) => logSafe(x.rel)).join(', '); const many = quiet.length > 1;
        const removed = [...new Set(quiet.map((x) => x.index))].length;
        const them = plural(quiet.length, 'it', 'them');
        const why = !moved ? `while ${hush} ${plural(quiet.length, 'stays', 'stay')}, which no track holding the text answers to, every sidecar of the`
            + ` text stays with ${them}, so a later shift of the tracks cannot leave ${them} speaking for a twin`
            : `its index shows the move: the track${plural(removed, '', 's')} ${hush} came from ${plural(removed, 'was', 'were')} removed and the twins after`
            + ` ${plural(removed, 'it', 'them')} moved up, so ${many ? 'those names do' : 'that name does'} not speak for the`
            + ` twin${plural(twins.length, '', 's')} now at ${twins.map((i) => `s${i}`).join(', ')}`;
        const { freed, retags, later, exposed, all } = land;
        const list = retags.length ? retags : later;
        const roles = [...new Set(list.flatMap((r) => r.gained))]; const lost = list.filter((r) => r.gained.includes('sdh'));
        const who = freed.length === quiet.length ? (many ? 'them' : 'that name') : freed.map((x) => logSafe(x.rel)).join(', ');
        const tail = !lost.length ? '' : `, and clean_and_remux's remove_sub_sdh=all would then remove ${lost.length < list.length
            ? lost.map((r) => `s${r.i}`).join(' and ') : plural(lost.length, 'it', 'them')}${!retags.length ? laterRest(land.rest) : exposed === null ? ''
            : `, then s${exposed}, the twin this sidecar names, once it moves up${all ? ', leaving no track of the text' : ''}`}`;
        const first = !moved || !list.length ? '' : ` - deleted first${retags.length ? '' : ', once the file is moved to Matroska'}, it lets ${who} retag ${
            plural(list.length, 'that twin', 'those twins')}${metadataMode === 'embedded' ? ' under method_import_metadata=sidecar' : ''}${roles.length
            ? ` with ${roleWords(roles)}` : ''}${tail}`;
        return `☑${streamTag(at)}[remove_source=true] Keeping ${logSafe(rel)} although its text is in the file - ${why}; delete ${hush} to let it go${first}\n`;
    };
    // The line a deletion adds when the sidecar's name held an original role no track holding its text has (deletionLoss).
    const originalLostLine = (f, holders) => ((f.extraTokens || []).includes('original') && holders.length
        && !holders.some((s) => s.disposition?.original === 1)
        ? `☒[remove_source=true] The original-language role ${logSafe(f.rel)} named is lost with it - ${isMp4Family(dstContainer)
            ? `${dstContainer} stores no original flag` : 'no track holding its text has the flag'}\n` : '');
    // What a sidecar is worth against stream s, which it may have been extracted from: a file at the name of a stream remove_source is about to strip would
    // otherwise become the ONLY copy, unexamined, and the import holds back a copy cut short of a stream still in the file. { state }: copyVerdict's
    // 'whole', 'short' (+ last, streamLast) or 'other' for a copy holding cues - 'whole' for an unedited copy whose track an mp4 conversion re-wrote, which
    // holds neither the track's text, cue texts nor cue times (measured on 8.1.2), and 'other' for another subtitle's (measured on 8.1.2: of two untitled
    // eng srt tracks, the 4000-cue one, moved up to the index of the 40-cue one an earlier cycle stripped, was stripped on that one's copy, whose last cue
    // starts 0.8 s before its own, and its whole text kept nowhere); 'whole' too for the stream's own text, and for an empty copy of an empty stream;
    // 'aborted' when it is empty, cue-less, or a bundle ffmpeg cannot decode while the stream has cues - what an interrupted run leaves
    // (readBundleSubtitle); 'unreadable' when its text holds a NUL beside other text (unreadableText); 'unknown' when either side could not be read,
    // and the caller keeps its old answer. p is the file read: the library's, or a copy the file API route downloaded (existingSidecarVerdictRemote); rel
    // names it, for its extension; `read` is a bundle's subtitle as bundleContent read it out, so the import reads no bundle twice.
    const existingSidecarVerdict = (s, rel, bundle, subs, p = libPathOf(rel), read = null) => {
        const hashes = embeddedTextHashes(subs);
        const span = embeddedSpan.get(s.index);
        if (!hashes || !span) return { state: 'unknown' };
        const ext = bundle ? 'ass' : path.extname(rel).slice(1).toLowerCase();
        let copy = read;   // the copy's subtitleRecord; none for a bundle ffmpeg could not decode
        if (!copy) {
            let buf = null;
            if (bundle) {
                const b = readBundleSubtitle(p);
                if (b.state === 'unknown') return { state: 'unknown' };
                if (b.state === 'ok') ({ buf } = b);
            } else {
                try { buf = Buffer.from(readTextCapped(p, SIDECAR_HASH_MAX), 'utf8'); } catch (e) { return { state: 'unknown' }; }
                if (unreadableText(buf.toString('utf8'))) return { state: 'unreadable' };
            }
            copy = buf ? subtitleRecord(buf, ext) : { span: { cues: 0, end: 0, last: 0 } };
        }
        const own = hashes.get(s.index);
        if (own && copy.sha1 === own) return { state: 'whole' };
        if (!copy.span.cues) return { state: span.cues ? 'aborted' : 'whole' };   // an empty copy of an empty stream is a copy
        return copyVerdict(copy, { span, timing: embeddedTiming.get(s.index), texts: embeddedTexts.get(s.index), untagged: embeddedUntagged.get(s.index) });
    };
    // Whether that verdict says an interrupted run left the file: nothing decodable where the stream has cues, or unreadable and empty.
    const leftIncomplete = (verdict, rel) => verdict.state === 'aborted' || (verdict.state === 'unknown' && !fileHasBytes(libPathOf(rel)));
    // The duplicates deduplicate=enabled_checkmedia removes this pass (the extract fills it): they leave the file, so the text they share with their keeper
    // is the keeper's alone (measured: counted, they stopped the folded keeper adopting either earlier sidecar, and a third was written for one track).
    const droppedDuplicates = new Set();
    // Whether this stream's text can decide what a file holds: the same pass read it (embeddedTextHashes), it has cues, and no other stream the file keeps
    // holds the same cue texts - two streams that share a text cannot tell their files apart, so neither adopts a file by it.
    const textDecides = (s, subs) => {
        if (!embeddedTextHashes(subs) || !embeddedCues.has(s.index) || embeddedEmptyIdx.has(s.index)) return false;
        const key = embeddedCues.get(s.index);
        return ![...embeddedCues].some(([i, k]) => i !== s.index && !droppedDuplicates.has(i) && k === key);
    };
    // Whether the file at p (rel names it, for its extension) holds no text while the stream has cues: 0 bytes, or no cue its text decodes to - what an
    // interrupted run leaves. Replacing it loses nothing, and left there it stands in for the stream at the next import, which fails on an empty styled
    // subtitle bundle, leaves an empty .srt or .ass out with a line, and takes a .vtt (or an .ass holding only its header) in as an empty track. The stream is
    // read only for a file that holds no cue, so a library already extracted pays for no ffmpeg pass; a bundle with bytes is judged under remove_source=true
    // only (existingSidecarVerdict). Never through a symbolic link; false whenever either side cannot be read, or its text holds a NUL beside other text.
    const emptyCopyAt = (s, p, rel, bundle, subs) => {
        try { if (isSymlinkAt(p) || !fs.statSync(p).isFile()) return false; } catch (e) { return false; }
        if (fileHasBytes(p)) {
            if (bundle) return false;
            let text = '';
            try { text = readTextCapped(p, SIDECAR_HASH_MAX); } catch (e) { return false; }
            if (unreadableText(text) || cueSpan(text, path.extname(rel).slice(1).toLowerCase()).cues) return false;
        }
        return !!embeddedTextHashes(subs) && embeddedCues.has(s.index) && !embeddedEmptyIdx.has(s.index);
    };
    // The decoded text of the sidecar at p - a bundle's subtitle as ffmpeg reads it out - or null when it cannot be read, or holds a NUL beside other text.
    const cueTextAt = (p, bundle) => {
        let text = '';
        if (bundle) {
            const b = readBundleSubtitle(p);
            if (b.state !== 'ok') return null;
            text = b.buf.toString('utf8');
        } else {
            try { text = readTextCapped(p, SIDECAR_HASH_MAX); } catch (e) { return null; }
        }
        return unreadableText(text) ? null : text;
    };
    // Whether the file at p holds this stream's subtitle by its cue texts (cueTextKey, against the same pass's read of the stream, which must decide -
    // textDecides): what a sidecar under any spelling but the current one and the previous sub_worker's titled or role-token one must show before it stands in
    // for the track (sidecarByText, earlierSidecarNames). p is the library's file, never read through a symbolic link, or a copy the file API route downloaded
    // (cueTextRemote); rel names it, for its extension. false whenever either side cannot be read, or its text holds a NUL beside other text.
    const sameCueText = (s, p, rel, bundle, subs) => {
        if (isSymlinkAt(p) || !textDecides(s, subs)) return false;
        const text = cueTextAt(p, bundle);
        return text !== null && cueTextKey(text, bundle ? 'ass' : path.extname(rel).slice(1).toLowerCase()) === embeddedCues.get(s.index);
    };
    // The same two tests where the node has no library view: the file is downloaded into a private staging directory, and curl refuses one past
    // SIDECAR_HASH_MAX before writing any of it (downloadLibraryFile), as embeddedTextHashes caps its own staging - uncapped, an 80 MiB file at a candidate
    // name was fetched whole before the read refused it (measured). 'same' when its cue texts are this stream's, 'empty' when the server holds it with no
    // text while the stream has cues, else 'other' - also whenever either side cannot be read.
    const cueTextRemote = (s, rel, bundle, subs) => {
        const dest = serverDestFor(rel);
        if (!dest) return 'other';
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subcue_')); } catch (e) { return 'other'; }
        const local = path.join(dir, `c${path.extname(rel).replace(/[^.a-z0-9]/gi, '')}`);
        const got = downloadLibraryFile(dest, local, SIDECAR_HASH_MAX);
        let answer = 'other';
        if (got.ok) answer = sameCueText(s, local, rel, bundle, subs) ? 'same' : (emptyCopyAt(s, local, rel, bundle, subs) ? 'empty' : 'other');
        else if (got.empty && embeddedTextHashes(subs) && embeddedCues.has(s.index) && !embeddedEmptyIdx.has(s.index)) answer = 'empty';
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return answer;
    };
    // The previous sub_worker's own spelling (2) where the node has no library view: sidecarExistsRemote's answer, the copy fetched with the same cap and
    // judged as emptyCopyAt judges a library file - with bytes but no cue it is empty, never adopted by name (measured: adopted, it let remove_source=true
    // take out the stream, and every import then failed on it). `unreadable` when its text holds a NUL beside other text (unreadableText).
    const ownSpellingRemote = (s, rel, bundle, subs) => {
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subcue_')); } catch (e) { dir = ''; }
        const local = dir ? path.join(dir, `c${path.extname(rel).replace(/[^.a-z0-9]/gi, '')}`) : '';
        const answer = sidecarExistsRemote(serverDestFor(rel), local, SIDECAR_HASH_MAX);
        const empty = !!answer.empty || (answer.state === 'present' && emptyCopyAt(s, local, rel, bundle, subs));
        let text = '';
        try { text = answer.state === 'present' && !bundle ? readTextCapped(local, SIDECAR_HASH_MAX) : ''; } catch (e) { text = ''; }
        if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ } }
        return { ...answer, empty, unreadable: unreadableText(text) };
    };
    // The file API route's existence check of a sidecar at a stream's current name, which is a download, capped at SIDECAR_HASH_MAX: with `judge`
    // (remove_source=true) the copy is saved to a private staging directory and judged there at once (existingSidecarVerdict), the directory gone before
    // this returns, so the verdict needs no second download. { answer, verdict }: verdict is null unless the answer is 'present' and the copy was judged.
    const sidecarAtNameRemote = (s, rel, bundle, subs, judge) => {
        let dir = '';
        if (judge) { try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subcue_')); } catch (e) { dir = ''; } }
        const local = dir ? path.join(dir, `c${path.extname(rel).replace(/[^.a-z0-9]/gi, '')}`) : '';
        try {
            const answer = sidecarExistsRemote(serverDestFor(rel), local, SIDECAR_HASH_MAX);
            return { answer, verdict: local && answer.state === 'present' ? existingSidecarVerdict(s, rel, bundle, subs, local) : null };
        } finally {
            if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ } }
        }
    };
    // existingSidecarVerdict where the node has no library view: the file at rel fetched with the same cap into a private staging directory and judged
    // there - 'unknown' when it cannot be fetched.
    const existingSidecarVerdictRemote = (s, rel, bundle, subs) => {
        let dir = '';
        try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_subcue_')); } catch (e) { return { state: 'unknown' }; }
        const local = path.join(dir, `c${path.extname(rel).replace(/[^.a-z0-9]/gi, '')}`);
        const dest = serverDestFor(rel);
        const got = dest ? downloadLibraryFile(dest, local, SIDECAR_HASH_MAX) : { ok: false };
        const verdict = got.ok ? existingSidecarVerdict(s, rel, bundle, subs, local) : { state: 'unknown' };
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ }
        return verdict;
    };
    // Whether two of this video's sidecar names restore a track the same way on import - the same title, language as the container stores it (langAgrees,
    // b's standing for the track) and flags, whatever their index. Under remove_source=true the file found by its text becomes the track's only copy, so one
    // spelling the track as it was brought back its old title and dropped a flag set since (measured: a hearing_impaired flag tag_disposition set between two
    // extracts, a retitle, a forced flag).
    const sameSpelledTrack = (a, b) => {
        const p = parseSidecar(a); const q = parseSidecar(b);
        const flags = (x) => [...new Set(x.disp)].sort().join();
        return !!p && !!q && p.title === q.title && langAgrees(q.lang, p.lang) && flags(p) === flags(q);
    };
    // Where this node can read the library: any other file beside the video whose name parses as one of this video's sidecars (parseSidecar, an s<N> anchor
    // at any index) in the stream's language as the container stores it (langAgrees) and its format, under any title and any tokens, stands in when its cue
    // texts are this stream's (sameCueText) - the spelling a reorder, a container conversion, an import into .mov, a .mov write's language respell or a flag
    // tag_disposition added gave the same track. A name another stream takes by name (claimed) is passed over, so two streams never share one file. The
    // enumerated earlier spellings (order) are tried first, then the rest by name, so every node picks the same file. The stream is read (embeddedTextHashes)
    // only when a candidate is there, so a first extract pays for no ffmpeg pass. null when none qualifies, or the directory cannot be listed.
    const sidecarByText = (s, current, order, bundle, subs, claimed) => {
        const want = parseSidecar(current);
        if (!want) return null;
        let listed = [];
        try { listed = fs.readdirSync(workLibDir()).sort(); } catch (e) { return null; }
        const here = new Set(listed);
        const tried = new Set([current]);
        const candidates = [];
        for (const n of [...order.filter((x) => here.has(x)), ...listed]) {
            if (tried.has(n) || claimed.has(n)) continue;
            tried.add(n);
            const p = parseSidecar(n);
            if (!p || p.index === null || p.bundle !== bundle || p.ext !== want.ext || !langAgrees(want.lang, p.lang)) continue;
            try { if (fs.statSync(libPathOf(n)).isFile()) candidates.push(n); } catch (e) { /* gone since the listing */ }
        }
        if (!candidates.length || !textDecides(s, subs)) return null;
        return candidates.find((n) => sameCueText(s, libPathOf(n), n, bundle, subs)) || null;
    };
    // Under remove_source=true, the files that rule leaves at this stream's own index, language and format under a spelling other than `keep` (the name
    // the extract keeps): a file whose cues are another stream's is that stream's to take and left out, and so is one of this stream's text, which its own
    // text decides. What is left the import brings back beside the track: { name, shared } - shared when it holds this stream's text and another stream's
    // too, so neither can take it; else text no stream holds, a user's edit under a name the track had before - unless its name gives other role flags
    // than the track's, or a title the track's lacks, which makes it another subtitle's, brought back as a track of its own (measured on 8.1.2: moved to
    // the index of a stripped forced track, the plain track was held on that track's only copy and told to rename it to its own name, dropping the forced
    // flag, or delete it), or it is cut short of another stream (existingSidecarVerdict's 'short'), which that stream's own hold names (measured on 8.1.2:
    // a forced, and a titled, track held on the cut copy of the plain track beside it, told to take it by a rename). What is left can be a stripped
    // track's only copy as well, so its line never says to delete it. Cue-less and unreadable files are left out.
    const strayAtIndex = (s, keep, bundle, subs, claimed) => {
        const want = parseSidecar(keep);
        const flags = (x) => [...new Set(x.disp)].sort().join();
        let listed = [];
        try { listed = fs.readdirSync(workLibDir()).sort(); } catch (e) { return []; }
        const out = [];
        for (const n of listed) {
            const p = n !== keep && !claimed.has(n) && parseSidecar(n);
            if (!want || !p || p.index !== s.index || p.bundle !== bundle || p.ext !== want.ext || !langAgrees(want.lang, p.lang)) continue;
            if (isSymlinkAt(libPathOf(n)) || !fileHasBytes(libPathOf(n)) || !embeddedTextHashes(subs)) continue;
            const text = cueTextAt(libPathOf(n), bundle);
            const ext = bundle ? 'ass' : p.ext;
            if (text === null || !cueTexts(text, ext).length) continue;
            const key = cueTextKey(text, ext);
            const owners = [...embeddedCues].filter(([i, k]) => k === key && !droppedDuplicates.has(i)).map(([i]) => i);
            if (owners.length && (!owners.includes(s.index) || textDecides(s, subs))) continue;
            if (!owners.length && (flags(p) !== flags(want) || (p.title && p.title !== want.title))) continue;
            const read = subtitleRecord(Buffer.from(text, 'utf8'), ext);
            if (subs.some((x) => x !== s && isTextSub(x) && existingSidecarVerdict(x, n, bundle, subs, undefined, read).state === 'short')) continue;
            out.push({ name: n, shared: owners.length > 0 });
        }
        return out;
    };

    // The subtitle roles a track's name fields give, rolesNamed on each field on its own, a role by its tag, so CC and SDH are one: what the duplicate fold
    // below and the import's sidecar merge weigh a title by.
    const rolesIn = (fields) => fields.flatMap((t) => rolesNamed(t, 'subtitle').map((k) => dispositionTypes[k].tag || k));
    // The title test metaMatchesStream and the import retune share: the title extract names a sidecar from (mediaTitleFor, a track an mp4 -> mkv conversion
    // left named only by a HANDLER_NAME tag included) against the sidecar's title as the name gives it (nameTextOf) - the track it was extracted from - or as
    // titleMetaArgs writes it, in escMeta's form - the track it was imported as: a double quote goes in as ', so that track never matched, and an import beside
    // it added a copy, or retagged it, on every pass (measured). A name with no title agrees with a track named by its HANDLER_NAME alone, since an extract
    // that read no handler names gave it no title token (and a user may untitle one), and the title an import writes cannot clear a handler - so a mismatch
    // there would retag the same track, or report it, on every pass (measured).
    const titleAgrees = (s, title) => [nameTextOf(title), escMeta(nameTextOf(title))].includes(mediaTitleFor(s))
        || (!nameTextOf(title) && !titleBesideHandler(s));
    // Whether sidecar m's title is exactly the cut extract makes of track s's title to fit NAME_BYTE_CAP beside the rest of m's name (encodeTitleCapped: this
    // version's role-keeping cut, or the previous one's head trim). Such a title holds no opinion on the track's: written back, it cut a title nobody had
    // edited, and compared, it disagreed on every pass (measured: a long commentary title retagged to end '... with the cast a'). Any other spelling - a
    // user's shortening rename among them - is the name's own.
    const titleCutFrom = (s, m) => {
        const t = m.title; const token = (ownSidecarBare(m.name) || '').slice(`${videoBase}.s${m.index}.`.length).split('.')[0];
        if (!t || m.index === null || !token) return false;
        const fixed = Buffer.byteLength(m.name, 'utf8') - Buffer.byteLength(token, 'utf8') - 1;
        return [[sidecarTitleOf(s), false], [earlierTitleOf(s), true]]
            .map(([full, head]) => full !== t && encodeTitleCapped(full, fixed, head, m.lang).cut).includes(t);
    };
    // Whether a track reading language `have` carries `lang`, a sidecar name's, as this container's write leaves it. Off .mov the two are one language
    // (langKey). On .mov the muxer stores a code as movLangCode spells it (Bokmål and Nynorsk as nor) or, where its table has none (Swedish, Croatian,
    // Serbian, Filipino), no language at all, so a track reading none agrees with any name: a name is then judged by its other parts and, where a file is
    // taken, by its text. `have` is the track's language as read, or as the current sidecar spelling gives it (extract compares two names).
    const langAgrees = (have, lang) => {
        const k = langKey(have || 'und');
        return dstContainer !== 'mov' ? k === langKey(lang || 'und') : k === langKey(movLangCode(lang || 'und')) || k === 'und';
    };
    // Does stream s carry the language (langAgrees) + title our import writes for sidecar or marker entry m? Language alone on an mp4-family target: a
    // subtitle imported there by a plugin that wrote no handler name lost its title on the next remux, and matching on the title would import it twice.
    const metaMatchesStream = (s, m, mp4) => langAgrees(resolveLang(s), m.lang) && (mp4 || titleAgrees(s, m.title));
    // Does a marker-listed sidecar RESEMBLE something in the file? The marker records what the last import muxed; only an extract that takes a subtitle
    // OUT removes its entry (see the extract branch), and the value is ordinary container metadata any file can carry, so both readers confirm it against
    // the streams as they stand rather than trusting it. This is the METADATA half (metaMatchesStream). A bundle additionally has to see a font attachment
    // - carrying fonts is its reason to exist. Metadata can only say "something like this is here", never "this one is here" (an edited sidecar keeps its
    // name and matches just as well), so a DELETION trusts it alone only for a bundle whose subtitle cannot be read out (bundleContent); the import skip
    // also leans on it when the text cannot be read, since a wrong skip loses nothing. Otherwise the sidecar's own bytes must be one of the tracks. Only a
    // TEXT subtitle can stand in for a loose sidecar - a PGS/VobSub track holds pictures, however well its metadata matches.
    const metadataMatchesEmbedded = (f, subs, anyFont, mp4Target) => (!f.bundle || anyFont)
        && subs.filter((s) => f.bundle || isTextSub(s)).some((s) => metaMatchesStream(s, f, mp4Target));

    // The subtitle list is a file the USER may have typed into, so it is removed only once it demonstrably has nothing left to say: every name in it gone
    // from disk AND at least one of them a sidecar we actually embedded. Both halves matter - the first makes a hand-added or mistyped line protective
    // (it names a file still there, so the list stays and the user can fix it), the second proves the list did its job. Deliberately NOT conditioned on
    // method_unmapped: a list written by a text_file run and imported through mount is exactly as spent. Nothing is lost either way - a text_file extract
    // seeds a fresh one when it next needs it.
    const deleteSpentSubtitleList = (delReason, marked) => {
        const listPath = libPathOf(subtitleListName);
        let text;
        try { text = readTextCapped(listPath, SUBTITLE_LIST_MAX); } catch (e) {   // no list at all is the normal case, and says nothing
            return e && (e.overCap || e.notRegular) ? `☒[${delReason}] Leaving ${subtitleListName} in place - ${e.message}\n` : '';
        }
        const entries = readSubtitleList(text).ok;
        if (!entries.length || !entries.some((n) => marked.has(n))) return '';
        if (entries.some((n) => fs.existsSync(libPathOf(n)))) return '';
        try { fs.unlinkSync(listPath); return `☑[${delReason}] Deleted ${subtitleListName} - every sidecar it listed is now in the file\n`; }
        catch (e) { return `☒[${delReason}] Could not delete ${subtitleListName}: ${logPath(e && e.message ? e.message : e)}\n`; }
    };
    // ====== END SIDECAR SCAN / HASH / DEDUP ======

    // #region SHARED helpers (3 sections: closed-caption probe … video fingerprint)
    // ===== SHARED [sub_worker, video_clean]: closed-caption probe =====
    // -=-=-= A53 probe constants / probeA53Captions  [sub_worker, video_clean] =-=-=-
    // Closed captions are not a stream. They ride INSIDE the video bitstream as A53/EIA-608 SEI, so no stream list mentions them and nothing
    // short of a decode-side probe can see them - which is also why a re-encode is the one operation that can destroy them. ffprobe's
    // -analyze_frames decodes a BOUNDED window of frames and sets the stream's closed_captions field from the caption side data it meets, at
    // a cost independent of duration (measured 0.02-24s across the sample corpus, a clip and a feature alike) because -read_intervals stops
    // the read instead of scanning to EOF. Do NOT reach for the movie=...[out0+subcc] filter to detect: it has no working bound - on a
    // caption-FREE file the subtitle output never ends, so ffmpeg decodes the whole file hunting packets that never arrive.
    const A53_PROBE_TIMEOUT_MS = 120000;
    const A53_PROBE_FRAMES = 400;   // captions are sparse, and a programme's opening is often silent; 400 frames spans enough to decide

    // Does the primary video stream carry A53 captions? Returns true / false / 'unknown' - and 'unknown' is NOT 'no': it means the probe could not
    // run, so a caller stays fail-safe rather than concluding the file is caption-free. absIndex is the primary's ABSOLUTE index, never v:0: Matroska
    // keeps a cover as a plain video track, which can sit ahead of the video (measured on a cover-first mkv: 0 A53 frames on v:0, 4 on the video's
    // own index); an absent index is 'unknown'. The answer is the stream's closed_captions, which ffprobe sets (1 or 0) only under -analyze_frames:
    // it agreed with a read of the frames' A53 side data on all 49 corpus inputs, window-boundary clips included (jellyfin-ffmpeg 8.1.2, 2026-11-19).
    // It is read as JSON, because -show_entries stream= prints each MPEG-TS/PS stream again under its program, and anything but 1 or 0 is 'unknown'.
    // stderr is discarded rather than buffered, so no run of decode errors can overflow spawnSync's buffer. `cap` is the test-injected verdict
    // (__awkCap.captions): supplying it short-circuits the spawn entirely, which is how the harness stays free of real binaries.
    const probeA53Captions = (filePath, ffprobePath, absIndex, cap) => {
        if (cap === true || cap === false) return cap;
        if (!filePath || !ffprobePath || !Number.isInteger(absIndex)) return 'unknown';
        try {
            const { spawnSync } = require('child_process');
            const args = ['-v', 'error', '-analyze_frames', '-select_streams', String(absIndex), '-read_intervals', `%+#${A53_PROBE_FRAMES}`,
                '-show_entries', 'stream=closed_captions', '-of', 'json', filePath];
            const r = spawnSync(ffprobePath, args, { encoding: 'utf8', timeout: A53_PROBE_TIMEOUT_MS, killSignal: 'SIGKILL',
                stdio: ['ignore', 'pipe', 'ignore'] });
            if (!r || r.status !== 0) return 'unknown';
            const s = (JSON.parse(r.stdout).streams || [])[0];
            return s && (s.closed_captions === 1 || s.closed_captions === 0) ? s.closed_captions === 1 : 'unknown';
        } catch (e) { return 'unknown'; }
    };
    // ===== END SHARED: closed-caption probe =====

    // ===== SHARED [clean_and_remux, sub_worker, video_clean]: closed-caption handoff =====
    // -=-=-= CC_TAG / CC_TOKENS / ccTokensOf  [clean_and_remux, sub_worker, video_clean] =-=-=-
    // The cross-plugin channel for embedded closed captions. They live in the video BITSTREAM rather than in a stream list, so sub_worker can read them out
    // to a sidecar or a subtitle track but can only DELETE them where its own -c copy pass may filter the bitstream (H.264, not HDR, not Dolby Vision);
    // video_clean is the only plugin that re-encodes video, so it is the only one that can be rid of them on anything else. The request therefore travels in
    // a global CC_TAG tag on the file, written by sub_worker and read by video_clean - and by clean_and_remux, whose subtitle filters would otherwise drop an
    // imported caption track unnoticed. It is SHARED so a token added or renamed on one side cannot go missing on the other: a writer and a reader whose
    // vocabularies drift fail SILENTLY, leaving the captions in the file twice. Deliberately not the awk_sub_worker marker - that is a list of sidecar PATHS
    // whose reader matches entries against paths, so a flag word pushed in there would be read as a filename.
    const CC_TAG = 'awk_cc';
    //   strip    - the captions are out (a sidecar or a subtitle track holds them) but the bitstream copy is still there; drop it on the next re-encode.
    //   removed  - the captions are out AND the bitstream copy went with them in that same pass: the fact paired with the `strip` request, telling every
    //              later pass there is nothing left to act on. It changes no encode command - video_clean probes and carries captions as on an untagged
    //              file - so the tag carried onto a video that still holds captions (an outside tool's re-encode keeps global tags) cannot drop them.
    //   none     - both caption fields were read and neither decoded to CEA-608 text, so no later pass need pay for that decode again. sub_worker's own
    //              memo: video_clean ignores it, because ffmpeg reads only CEA-608 and a CEA-708-only service reads empty on both fields (cea708_dtv.mpg,
    //              89+12 valid 708 triplets), so dropping the caption data on `none` would destroy a service nothing can extract.
    //   decoded  - a read of field 1 finished; decoded2 - a read of field 2 finished. sub_worker reads both, and counts field 1 as read under decoded2 alone
    //              too (an earlier build read field 2 into the field-1 name after an empty first read). Its own progress memos, stamped by the pass that
    //              runs the read: an empty sidecar with neither behind it was left by an interrupted read, not by an empty channel. Every other reader
    //              ignores them.
    //   fp:<id8>.<dig> - the video field 1 was read from (the video fingerprint section). An fp with no read token beside it is a read video_clean
    //              withdrew because the video changed under its request, so sub_worker reads the captions of the video that is there.
    //   imported - the captions are already embedded as a real subtitle track, so sub_worker must not read them out a second time. On Matroska each
    //              track sub_worker imports also carries awk_cc=imported in its own tags (the imported caption track section).
    const CC_TOKENS = { strip: 'strip', removed: 'removed', none: 'none', decoded: 'decoded', decoded2: 'decoded2', imported: 'imported' };
    // The value is a COMMA LIST and every reader splits it, because the states genuinely combine: an imported round trip that could not strip in its own pass
    // records `imported,strip` - and `imported,removed` where it could. An empty channel records `none` - it never owes a strip. A writer therefore EXTENDS
    // the tag rather than replacing it with one token - a whole-value overwrite would erase a pending request instead of deferring it. A REQUEST is retired
    // by whoever SERVES it, and only then: sub_worker's in-pass strip or video_clean's encode rewrites `strip` to `removed`, taking the fp with it. Without
    // that the tag only ever grows, and a satisfied request is indistinguishable from a fresh one - a file that later regains captions (a re-muxed capture,
    // an external tool re-inserting A53 SEI) has them dropped by a request answered encodes ago. `none` and `imported` are never retired: memos about the
    // file, not requests, they stay true for its life - bar video_clean's clear of a request whose caption track is gone, which keeps only the fp.
    const ccTokensOf = (tags) => getTagCI(tags || {}, CC_TAG).toLowerCase().split(',').map((t) => t.trim()).filter(Boolean);
    // ===== END SHARED: closed-caption handoff =====

    // ===== SHARED [sub_worker, video_clean]: video fingerprint =====
    // -=-=-= STILL_CAPABLE_CODECS / primaryVideo  [sub_worker, video_clean] =-=-=-
    // The video a file is about - the one video_clean encodes and fingerprints, and sub_worker reads captions from - picked the same way in both, so a caption
    // read is checked against the stream it was read from. Among the video streams that are not cover art: a default-flagged one, then one whose codec is
    // not also a stills codec (mjpeg, mjpegb and jpeg2000 are real video too - see IMAGE_CODECS), then the first. A dispositionless mjpeg track ahead of a
    // default-flagged HEVC is passed over; a camcorder file whose one video is MJPEG keeps it.
    const STILL_CAPABLE_CODECS = ['mjpeg', 'mjpegb', 'jpeg2000'];
    const primaryVideo = (streams) => {
        const rank = (s) => (s.disposition?.default === 1 ? 0 : 2) + (STILL_CAPABLE_CODECS.includes(codecNameOf(s)) ? 1 : 0);
        return (streams || []).filter((s) => codecTypeOf(s) === 'video' && !isCoverArt(s))
            .reduce((best, s) => (best === undefined || rank(s) < rank(best) ? s : best), undefined);
    };
    // -=-=-= FINGERPRINT_* / FINGERPRINT_RE / videoId8 / isOriginalPath / videoDigest / fpText  [sub_worker, video_clean] =-=-=-
    // A fingerprint names one video stream as <id8>.<dig>: videoId8, then videoDigest's 8 hex, or n where its window held no non-keyframe packet, or x where
    // the read failed. video_clean stamps one on a size verdict (awk_vq) and checks a caption request against one; sub_worker binds a caption read to one.
    // The read takes the first 120 packets (~10 KB of output): 0.02-0.11 s locally, 0.30-0.47 s cold over SMB, measured 2026-10-22.
    const FINGERPRINT_PACKETS = 120;
    const FINGERPRINT_TIMEOUT_MS = 20000;
    const FINGERPRINT_MAX_BYTES = 1024 * 1024;
    // A stored fingerprint split into its id8 and dig; a value that does not match is no fingerprint at all.
    const FINGERPRINT_RE = /^([0-9a-f]{8})\.([0-9a-f]{8}|n|x)$/;
    // The fingerprint's free half, from ffProbeData alone: what the stream IS (codec, profile, size, pixel format).
    const videoId8 = (s) => require('crypto').createHash('sha1').update(`${s.codec_name}|${s.profile ?? ''}|${s.width}x${s.height}|${s.pix_fmt}`)
        .digest('hex').slice(0, 8);
    // Whether a path is the library original - what a classic job's first pass reads - not a later pass's cache. The harness's injected answers key on it.
    const isOriginalPath = (p) => !!p && p === otherArguments?.originalLibraryFile?.file;
    // The fingerprint's content half: the first 8 hex of sha1 over the MD5 data hashes of the NON-keyframe packets among the stream's first 120 -> 8 hex,
    // '' when that window holds none (an all-intra source: the 16 GB ProRes sample gave 0), null when the read failed or read nothing. Keyframes are left out
    // because mkvmerge rewrites them (+2463 B on the first, measured) while every other packet stays byte-identical: the digest was identical through
    // ffmpeg -c copy, mkv<->mp4, mkvmerge, mkvpropedit and MP4Box, and different on every re-encode, a same-settings second generation included. The ABSOLUTE
    // index of the primary (primaryVideo), never v:0, which would hash a poster ahead of the video. The harness answers from
    // __awkCap.videoDigest.{working,original} and never spawns; a missing key reads as a failed read.
    const videoDigest = (filePath, ffprobePath, absIndex, timeoutMs) => {
        const cap = otherArguments && otherArguments.__awkCap;
        if (cap) {
            const v = (cap.videoDigest || {})[isOriginalPath(filePath) ? 'original' : 'working'];
            return typeof v === 'string' && (v === '' || /^[0-9a-f]{8}$/.test(v)) ? v : null;
        }
        if (!ffprobePath) return null;
        try {
            const r = require('child_process').spawnSync(ffprobePath, ['-v', 'error', '-select_streams', String(absIndex), '-read_intervals',
                `%+#${FINGERPRINT_PACKETS}`, '-show_entries', 'packet=flags,data_hash', '-show_data_hash', 'MD5', '-of', 'default=nw=1:nk=1', filePath],
            { encoding: 'utf8', maxBuffer: FINGERPRINT_MAX_BYTES, timeout: timeoutMs, killSignal: 'SIGKILL' });
            const body = r && !r.error && r.status === 0 ? String(r.stdout || '').trim() : '';
            const lines = body ? body.split(/\r?\n/) : [];
            if (!lines.length || lines.length % 2) return null;
            const hashes = [];
            for (let i = 0; i < lines.length; i += 2) {
                const hash = lines[i + 1].trim();
                if (!/^MD5:[0-9a-f]{32}$/.test(hash)) return null;
                if (!lines[i].trim().startsWith('K')) hashes.push(hash);
            }
            return hashes.length ? require('crypto').createHash('sha1').update(hashes.join('\n')).digest('hex').slice(0, 8) : '';
        } catch (e) { return null; }
    };
    // A fingerprint's text: the stream's id8, then its digest, n or x.
    const fpText = (s, dig) => `${videoId8(s)}.${dig === null ? 'x' : dig || 'n'}`;
    // -=-=-= CC_FP_PREFIX / ccFpOf / ccFpStaleWhy  [sub_worker, video_clean] =-=-=-
    // The awk_cc token that binds a caption read to the video it was read from: fp:<fingerprint>. ccFpOf gives the fingerprint of the first one, or ''.
    const CC_FP_PREFIX = 'fp:';
    const ccFpOf = (tokens) => (tokens.find((t) => t.startsWith(CC_FP_PREFIX)) || '').slice(CC_FP_PREFIX.length);
    // Why a caption read's fingerprint no longer describes `stream` ('' while it does), asked before a step that deletes captions on that read's word. Only
    // an INHERITED fp is checked: one the library original does not carry was written in this job, on the video this job holds, and is trusted with no
    // read. No fp (a read from before the binding) is trusted, and an n or x fingerprint is checked on its identity only. `digest` is a thunk, so a
    // changed id8 spends nothing. A digest that cannot be read counts as stale, the opposite of the awk_vq fence on purpose: a wrongly trusted read
    // deletes captions, a wrongly doubted one costs one re-read.
    const ccFpStaleWhy = (tokens, origTokens, stream, digest) => {
        const fp = ccFpOf(tokens);
        if (!fp || fp !== ccFpOf(origTokens)) return '';
        const m = FINGERPRINT_RE.exec(fp);
        if (!m) return 'its fingerprint token is unreadable';
        if (m[1] !== videoId8(stream)) return 'its format changed';
        if (!/^[0-9a-f]{8}$/.test(m[2])) return '';
        const dig = digest();
        return dig === null ? 'the fingerprint read failed' : dig !== m[2] ? 'its content changed' : '';
    };
    // ===== END SHARED: video fingerprint =====
    // #endregion

    // ====== EMBEDDED CLOSED CAPTIONS ======
    // Captions are read out through the lavfi `movie` source with its subcc output, which decodes the video and surfaces the A53 caption channel as a
    // subtitle stream. It is the only route ffmpeg offers, and it is a DECODE - so it is reached only after the cheap bounded probe (the shared
    // closed-caption probe section) says the file has captions at all. Intent is recorded in the shared awk_cc tag (the closed-caption handoff section),
    // which is how a removal request survives the one thing this plugin cannot always do: taking the captions out of a bitstream it may not filter.

    // The movie= filename runs TWO parsers - the filtergraph, then the filter's own key=value splitter - and each character is special at a different
    // level. Measured on the production binary: ':' '=' are option-level (depth 2), '[' ']' ',' ';' filtergraph-level (1), '\' and '\'' special at BOTH
    // (3); everything else, spaces included, passes untouched. The backslash pass must run FIRST or it re-escapes what the later passes add. ESCAPES
    // rather than refuses, because a Windows path always contains ':' - refusing would disable the feature on every Windows node. Absolute paths only: a
    // RELATIVE path whose first component precedes a ':' is read by ffmpeg as a protocol name, which no escaping fixes.
    const escapeMoviePath = (p) => String(p)
        .replace(/[\\']/g, (c) => `\\\\\\${c}`)
        .replace(/[:=]/g, (c) => `\\\\${c}`)
        .replace(/[[\],;]/g, (c) => `\\${c}`);

    // The caption sidecar is named through sidecarBasename like any other, from a stand-in stream describing what the captions ARE: they belong to the video
    // stream (so its index anchors the name and can never collide with a real subtitle's), they carry no language of their own, and closed captions are the SDH
    // role in this plugin's vocabulary. Going through sidecarBasename is what keeps parseSidecar its exact inverse, so the import side needs no special case.
    const CC_LANG = 'und';
    const ccPseudoStream = (videoIdx) => ({ index: videoIdx, codec_name: 'subrip', tags: { language: CC_LANG }, disposition: { hearing_impaired: 1 } });
    // A caption field is read through cc_dec's field selector, -data_field, an input option on the lavfi caption source: 0 reads field 1 (CC1/CC2), 1 reads
    // field 2 (CC3/CC4). Each field is named explicitly - the default (auto) locks onto whichever field it meets first, so a broadcast that pads field 1 reads
    // empty on it; auto equals 0 on all 13 caption samples (jellyfin-ffmpeg 8.1.2). cc_dec has no channel option: CC2 or CC4 alone is read, two services
    // sharing one field decode interleaved into one garbled sidecar, and CEA-708 is never read (all measured).
    // Each read names the video it decodes, `videoIdx` - the primary, the one the caption probe checks and video_clean encodes and fingerprints - as
    // stream_index, which movie= hands to av_find_best_stream as the ABSOLUTE stream number. Left to that pick (default flag, then frames probed), two default
    // HEVC videos in Matroska tie - the probe stops after 6 frames - and the first stream wins (measured on jellyfin-ffmpeg 8.1.2: 204 bytes from stream 0,
    // which carried the captions, beside a default video with 1.3x to 13x its frames).
    // The IN-PLUGIN read of one field, as argv - both unmapped routes run it, one placeSidecars call per field (ccReadViaApi). The MAPPED routes' preset
    // forms are built below: they name file.file because Tdarr runs that command against the working file, where this spawn needs the real path the node
    // holds now.
    const ccLavfiArgs = (dataField, videoIdx) => ['-data_field', String(dataField), '-f', 'lavfi', '-i',
        `movie=${escapeMoviePath(String(file._id || file.file || ''))}:stream_index=${videoIdx}[out0+subcc]`, '-map', '1:s:0', '-c:s', 'text', '-f', 'srt'];
    // The mapped routes' read: one lavfi input per field, in field order, at the head of the OUTPUT side (Tdarr's own -i is spliced in ahead, so on the input
    // side they would become input 0 and shift every -map 0), each read out by its own -map <1+i>:s:0 output. One run decodes the video once per field
    // (additive: 0.84 + 0.78 s single against 1.72 s for both on 60 s of 1080i), every sidecar byte-identical to a single-field read (measured on five
    // samples), and an empty field writes a 0-byte srt.
    const ccPresetInputs = (fields, videoIdx) => fields
        .map((f) => `-data_field ${f - 1} -f lavfi -i "movie=${escapeMoviePath(file.file)}:stream_index=${videoIdx}[out0+subcc]" `).join('');
    // The one wording for "the caption channel was read out to this sidecar", shared by the same two routes.
    const ccReadLine = (videoIdx, name) => `☑${streamTag(videoIdx)}[embedded_cc=enabled] Read the embedded closed captions -> ${name} as plain text,`
        + ' without their italics or positioning\n';
    // ====== END EMBEDDED CLOSED CAPTIONS ======

    // #region SHARED helpers (2 sections: special language code … language token recognition)
    // ===== SHARED [audio_clean, clean_and_remux, stream_ordering, sub_worker]: special language code =====
    // -=-=-= isNonLang  [audio_clean, clean_and_remux, stream_ordering, sub_worker] =-=-=-
    // The special / non-language ISO 639-2 codes plus the qaa-qtz private-use range: und (undetermined), mul (multiple), zxx (no linguistic content),
    // mis (uncoded). One predicate so every consumer agrees on the set - knownLangToken ACCEPTS these in the free-text language lists, and clean_and_remux
    // accepts them in language_sub, refuses them in language_fill, and passes them unrewritten through tag canonicalisation. Drift the set in one spelling
    // and one settings string would mean different things at different pipeline stages.
    const isNonLang = (k) => k === 'und' || k === 'mul' || k === 'zxx' || k === 'mis' || /^q[a-t][a-z]$/.test(k);
    // ===== END SHARED: special language code =====
    // ===== SHARED [audio_clean, stream_ordering, sub_worker]: language token recognition =====
    // -=-=-= knownLangToken  [audio_clean, stream_ordering, sub_worker] =-=-=-
    // Is an already-folded langKey a recognised language token: any real language in any form (langKey folds en/eng/English/en-US/pt-BR to one base code), or
    // one of the special/private codes isNonLang accepts (load-bearing rather than laxness: stream language tags carry them, so a list has to be able to name
    // them). Why an unrecognised token STOPS the file is per-plugin and stays above this section, since it depends on what that plugin's input scopes; the
    // message itself is failLangToken.
    const knownLangToken = (key) => isNonLang(key) || !!langDisplayName(key);
    // ===== END SHARED: language token recognition =====
    // #endregion

    // ====== GUARDS + INPUT VALIDATION (before the try, per the suite's failFile convention) ======
    // WHICH STAGE this is. The plugin declares no Stage, so Tdarr runs it in both stacks; post-processing is handed exactly {homePath, handbrakePath,
    // ffmpegPath, mkvpropeditPath, originalLibraryFile}, and homePath is the discriminator because it is POSITIVE evidence - it appears nowhere else.
    // Testing for the ABSENCE of configVars/job would misread any caller that simply passes less (the flow shim passes no configVars at all, and would
    // take the delete-only path on a normal transcode); the two negatives stay as corroboration, so a release that adds homePath to pre-processing cannot
    // silently flip the branch. This stage can legitimately arrive without ffProbeData, so the probe guard below belongs to pre-processing alone.
    const isPostProcessing = !!otherArguments?.homePath && !otherArguments?.configVars && !otherArguments?.job;
    if (!isPostProcessing && (!file.ffProbeData || !Array.isArray(file.ffProbeData.streams))) {
        failFile('No ffProbe stream data available for this file - the plugin cannot process it');
    }
    const action = ddValue(inputs.action, 'import');
    // Deleting the sidecar FILES is remove_source's decision alone in every mode - deduplicate only ever decides what counts as a duplicate. An unrecognised
    // value FAILS the file rather than falling through to a default, since the three modes do materially different amounts of work and a typo must not
    // quietly pick one. That is true of every dropdown here, which is why they are validated together below.
    const dedupeMode = ddValue(inputs.deduplicate, 'enabled_only_sidecar');
    const dedupeSidecars = dedupeMode !== 'disabled';          // both enabled values collapse identical-text sidecars and skip one already embedded
    const dedupeStreams = dedupeMode === 'enabled_checkmedia'; // only this one reads the file's own tracks, to find a duplicate or an empty one
    const ccMode = ddValue(inputs.embedded_cc, 'disabled');
    const metadataMode = ddValue(inputs.method_import_metadata, 'embedded');
    const unmappedMode = ddValue(inputs.method_unmapped, 'error');
    // Every dropdown's accepted set, as ONE table driving the shared checkDropdowns loop: input_surface_diff.js locates each validator here to report an
    // accepted-but-not-offered value, and a retired value must STOP the file (CLAUDE.md's retired-option policy). The message names the NORMALISED value, as
    // the other four plugins do.
    const dropdownChecks = [
        ['action',                 action,        ['extract', 'import']],
        ['deduplicate',            dedupeMode,    ['disabled', 'enabled_only_sidecar', 'enabled_checkmedia']],
        ['embedded_cc',            ccMode,        ['disabled', 'enabled']],
        ['method_import_metadata', metadataMode,  ['embedded', 'sidecar']],
        ['method_unmapped',        unmappedMode,  ['error', 'mount', 'text_file']],
    ];
    checkDropdowns(dropdownChecks);
    // Only a video: '' (a file Tdarr could not classify) skips too, as in the other four - the post-processing pass included, whose file object Tdarr
    // builds with the same scan that sets fileMedium.
    if (file.fileMedium !== 'video') return skip('☑File is not a video\n');
    // A language token that is not a language FAILS the file. only_languages scopes which subtitles are touched at all, so a typo ('eng,fer') silently matches
    // nothing and every subtitle in that language is quietly left out of the extract - the user gets a clean run that did none of the work they asked for, with
    // no way to tell it apart from a file that genuinely had no such subtitle. Stopping is the far cheaper failure. The und/mul/zxx/mis/qaa-qtz allowance is
    // load-bearing, NOT laxness: the filter is compared against langMatchKey(resolveLang(s) || 'und'), so scoping on 'und' is how untagged subtitles are
    // selected.
    const onlyLangRaw = splitList(inputs.only_languages);
    checkLangLists([['only_languages', onlyLangRaw]]);

    const streams = (file.ffProbeData && file.ffProbeData.streams) || [];   // [] only in post-processing, which reads the file through probeCurrentFile instead
    // Built from the array validated just above, so the token set that PASSED is provably the one the filter executes - two independent parses of one input
    // would let a hardening of either drift out of the other. Folded through langMatchKey (en/eng/English match, and Norwegian matches Bokmål and Nynorsk);
    // null, never an empty Set, means "no filter", which is what both consumers test for.
    const langFilter = onlyLangRaw.length ? new Set(onlyLangRaw.map(langMatchKey)) : null;
    // One setting, both directions: remove the source copy once its content is confirmed at the destination - the embedded track after an extract, the
    // sidecar file after an import. Each direction keeps its own verification; this only ever answers whether removal was asked for.
    const removeSource = String(inputs.remove_source) === 'true';
    // A library with an output folder (Tdarr's folder-to-folder conversion, the library setting folderToFolderConversion) puts the accepted file in the
    // output tree, while every sidecar is placed beside the SOURCE (sidecar path derivation): an extract that removes the subtitles would leave the output
    // without them and their only copy where it never looks - stranded entirely once the library's delete-source option removes that folder's video.
    // Stopped as a settings error, on every file, so the combination is fixed once rather than discovered per file.
    if (!isPostProcessing && action === 'extract' && removeSource && String(librarySettings?.folderToFolderConversion) === 'true') {
        failFile('[action=extract][remove_source=true] This library writes its output to another folder (folder-to-folder), but sidecars are placed'
            + ' beside the source file, so the extracted subtitles would leave the output video for a folder it never sees - set remove_source=false'
            + ' for this library');
    }
    const dstContainer = String(file.container || '').toLowerCase().trim();
    const isMp4 = isMp4Family(dstContainer);
    // Everything this plugin remembers between passes is a GLOBAL container tag - awk_sub_worker (which sidecars are already in the file) and awk_cc (what was
    // done about the bitstream captions) - so on a marker-hostile container the plugin has no memory at all and every pass starts from scratch. What that
    // costs depends on the operation, so each site decides for itself rather than the whole plugin declining: an extract memoises through the SIDECAR ON DISK
    // and needs no tag, while an import has nothing else to tell an already-embedded sidecar from a new one.
    const canRecord = markerPersists(dstContainer);
    // Pre-processing stops here on a container it cannot write back: an extension no muxer writes (outputMuxerArg). Post-processing writes nothing, so it
    // still deletes the sidecars of such a file.
    if (!isPostProcessing && outputMuxerArg(dstContainer) === null) return skip(noMuxerSkipLine(dstContainer));
    // The skip for a stream the container refuses even on a copy (copyRefusedSkipLine), or one the copy back would lose (CONTAINER_LOSES_COPY): every write
    // here copies every stream but what an extract under remove_source=true takes out (extractTakes, fontsLeave), which the write meets at its commit
    // (commitWithExpected), and the subtitles it imports or de-duplicates, which neither table lists bar a .webm's or Ogg's own refusals. Each action
    // meets it where it first knows it has work - extract past its nothing-to-do test; import at its sidecar scan, where waiting sidecars meet a refused
    // video first, which skips the file, and then the marker refusal (every container the loss table lists is marker-hostile), which names the lost stream
    // too and fails it, while a caption read with none waiting skips - before the caption read, which decodes the video, and before any sidecar is written,
    // renamed or imported, so a pass with nothing to do logs its own line. Only the caption plan runs ahead of it: its probe, which decides whether there is
    // a read at all, and its removal of the empty caption sidecars an interrupted read left, which a media server would otherwise list. A pass that places
    // its sidecars through the file API (placeViaApi) puts them in the library without writing the video, so it meets the check at its write instead
    // (commitWithExpected) and still places its subtitles' sidecars; post-processing writes nothing. apiWriteSkips is that skip known up front, so such a
    // pass says no removal or loss its write does not make.
    // What an extract under remove_source=true takes out of the video, so its write copies none of it: the text subtitles in only_languages, and the fonts
    // their styled bundle archives once no styled subtitle stays behind (the font removal's own test). A bundle that fails keeps its fonts, which the write
    // then meets at its commit.
    const extractTakes = (s) => action === 'extract' && removeSource && codecTypeOf(s) === 'subtitle' && isTextSub(s)
        && !(langFilter && !langFilter.has(langMatchKey(resolveLang(s) || 'und')));
    const styledSubs = streams.filter((s) => codecTypeOf(s) === 'subtitle' && isStyledSub(s.codec_name));
    const fontsLeave = styledSubs.length > 0 && styledSubs.every(extractTakes);
    const copyRefused = isPostProcessing ? '' : copyRefusedSkipLine(dstContainer, streams.filter((s) => !extractTakes(s)
        && !(fontsLeave && codecTypeOf(s) === 'attachment' && isFontAttachment(s))));
    const copyStop = isPostProcessing || placeViaApi() ? '' : copyRefused || copyLostSkipLine(dstContainer, streams);
    const apiWriteSkips = !isPostProcessing && placeViaApi() && !!(copyRefused || copyLostSkipLine(dstContainer, streams));
    // Whether this pass holds its caption read back, and promises none: on the mapped route wherever the write skips (copyStop), ahead of the read; on the
    // file API, whose read runs in-plugin, wherever the container refuses the video's copy (copyRefused). Placed there, the caption sidecars would stand in
    // the library with no read on record - the skipped write records none, and an .ogv or .mxf none at all - so after the remux the refusal asks for no pass
    // reads the captions again and none records their removal from the video; held back, the remuxed file's pass reads them and records their removal. An
    // extract from a .ts whose copy would lose a stream keeps its file-API read, so a file that is never remuxed still gets its caption sidecars. An import
    // into a container that cannot store the marker it records (canRecord) holds it back on every route: its sidecars could never go in (failMarkerHostile),
    // and with no memo stored every pass would decode the video again - so the pass says why (ccHostileLine), and that refusal names the captions.
    const ccNoRead = !!(copyStop || copyRefused) || (action === 'import' && !canRecord);
    // ====== END GUARDS + INPUT VALIDATION ======

    // ====== POST-PROCESSING: remove sidecars now that the import is ACCEPTED ======
    // The only hook that runs after Tdarr's accept gate, and so the only place a sidecar THIS job embedded may be deleted; one whose text
    // the library file already held is deleted by the import's redundant-only branch. Deleting during pre-processing would destroy the
    // sidecars of a transcode the user then REJECTS: the muxed copy goes with the work directory and the library file never had those
    // subtitles, so they would exist nowhere. This stage also runs SERVER-side, which is what lets it clean up on behalf of an UNMAPPED
    // node - the file API offers upload and download but nothing that removes a path, while the server simply has the library on disk.
    // Nothing here may throw: the post-processing runner swallows exceptions, so a throw would be invisible. Nothing here needs to either
    // - a delete that fails leaves a sidecar the marker already excludes from re-import, and the next pass over this file retries it.

    // The streams and global tags of the file as it stands NOW. Pre-processing is always handed ffProbeData; the post-processing stage may not be, so fall
    // back to running ffprobe here - otherArguments supplies ffmpegPath and ffprobe sits beside it under the matching name. null means neither route
    // worked, which the caller must read as "cannot confirm what is embedded" and therefore delete nothing.
    const PROBE_TIMEOUT_MS = 300000;   // the ceiling on its ffprobe: it scales with the container, and is a ceiling on a hang, not a target
    const probeCurrentFile = () => {
        const ff = file.ffProbeData;
        if (ff && Array.isArray(ff.streams)) return { streams: ff.streams, tags: ff.format?.tags || {} };
        const target = String(file._id || file.file || libFilePath || '');
        if (!target) return null;
        // The shared deriveFfprobePath, not a second hand-rolled regex: it replaces only the FINAL path component (the
        // production path carries 'ffmpeg' as a DIRECTORY too), checks that the result is a regular file (isFile), and returns
        // '' when the binary cannot be located. A lenient local regex that let an unexpected basename slip through to the
        // unmodified ffmpeg path would run FFMPEG with ffprobe's arguments and misreport the failure as an unreadable file.
        const ffprobePath = deriveFfprobePath(ffmpegPathOf(otherArguments));
        if (!ffprobePath) return null;
        const r = spawnSync(ffprobePath, ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', target],
            { encoding: 'utf8', timeout: PROBE_TIMEOUT_MS, maxBuffer: SPAWN_MAX_OUTPUT_BYTES, killSignal: 'SIGKILL' });
        if (r.error || r.status !== 0) return null;
        try {
            const j = JSON.parse(r.stdout); return Array.isArray(j.streams) ? { streams: j.streams, tags: j.format?.tags || {} } : null;
        } catch (e) { return null; }
    };

    // remove_source's actual deletion. Called ONLY from the post-processing pass, once Tdarr has accepted the transcode and moved it into the library,
    // so the embedded copy is the one that survives. This unlink is irreversible, so each marker-listed sidecar has to be proved against the accepted
    // file's own text before it goes; the marker VALUE still scopes deletion to names we listed, so no file outside this video's sidecars is ever a
    // candidate. A false negative merely keeps the sidecar (a later pass, or the user, removes it) and never loses subtitle content, so this fails safe.
    const deleteImportedSidecars = (streamList, globalTags, mp4Target) => {
        const delReason = 'remove_source=true';   // this pass only runs when removal is on
        const entries = decodeMarkerEntries(getTagCI(globalTags || {}, SUB_MARKER_TAG));
        const marked = new Set(entries.map((e) => e.rel));
        if (!marked.size) return { deleted: 0, log: '' };
        const recorded = new Map(entries.map((e) => [e.rel, e.sha]));
        const scan = scanSidecarDirs();
        if (scan.err) {
            return { deleted: 0, log: `☒[${delReason}] Cannot read the library directory to remove imported sidecars: `
                + `${logPath(scan.err.message || scan.err)}\n` };
        }
        const embedded = streamList.filter((s) => codecTypeOf(s) === 'subtitle');
        const anyFont = streamList.some((s) => codecTypeOf(s) === 'attachment' && isFontAttachment(s));
        // Language + title is a proxy for "this is in the file"; the TEXT is the fact itself, and only the fact may authorise an unlink. So the content test
        // is the ONLY one for an ordinary sidecar; a bundle is proved by the subtitle inside it plus every font it carries in the file, byte for byte
        // (bundleFontsInFile) - the metadata match serves only a bundle that cannot be read out. That is also what lets a copy the user named themselves be
        // cleaned up: its title matches no track by construction, yet its content is provably one of them. The hashes cost embeddedTextHashes' read of the
        // accepted library file on every successful round trip (one pass, and one more per text track beside a track ffmpeg cannot decode) - the price of
        // never unlinking a sidecar on a resemblance. `confirmedWhy` returns the REASON it may go, for the deletion line to report.
        let hashes;
        // 'text' / 'roundtrip' / null - which identity proved it (sidecarMatch); the loop below keeps a round-trip match the import stripped.
        const contentConfirms = (f) => {
            if (f.bundle) return null;
            if (hashes === undefined) hashes = embeddedTextHashes(embedded);
            if (!hashes || !hashes.size) return null;
            return sidecarMatch(f, mp4Target, hashes.values());
        };
        // On a miss, the track holding it with every cue moved by one small shift (shiftedTrack): a sidecar 7.1.4 imported into a file whose audio carries a
        // CodecDelay reads 21 ms off on 8.1.2. Taken only where that shift is the file's own audio delay (delayMoved) and the sidecar's text is still the
        // one the marker recorded at its import (sameAsRecorded): one the user re-timed - by 0.1 s or less, which reads exactly the same - is no copy of the
        // track, and stays, as does one whose entry recorded no hash. A marker an earlier build wrote can hold a re-time's own hash (every write re-hashed
        // the entries it carried), so the delay is what tells the two apart there. Every other sidecar on disk with its text must pass the same test, as
        // every member of an import's group must (delayTaken): one the import found at that shift and said stays on disk is not deleted here either.
        // { index, shift, how }, or null.
        const onDisk = scan.rels.map(parseSidecarRel).filter((x) => x && !x.bundle);
        const unchangedImport = (x) => sameAsRecorded(x, recorded.get(x.rel));
        const shiftedConfirms = (f) => {
            if (f.bundle || contentConfirms(f) || !hashes || !hashes.size || !unchangedImport(f)) return null;
            const sha = sidecarContent(f)?.sha1;
            if (onDisk.some((x) => x.rel !== f.rel && sidecarContent(x)?.sha1 === sha && !unchangedImport(x))) return null;
            const moved = shiftedTrack(f, mp4Target, hashes);
            return moved && delayMoved(f, moved.shift, streamList, mp4Target) ? moved : null;
        };
        // Whether a track holds sidecar f's round trip at its own times with every tag taken out (untaggedCueKey, timingApart): the two differ in tags alone.
        const untaggedHeld = (f) => {
            sidecarRoundTripHash(f, mp4Target);
            const rt = `${mp4Target ? 'mp4' : 'mkv'}|${f.rel}`;
            const key = roundTripUntagged.get(rt); const times = String(roundTripTiming.get(rt)?.times);
            return !!key && [...hashes.keys()].some((i) => embeddedUntagged.get(i) === key && String(embeddedTiming.get(i)?.times) === times);
        };
        const confirmedWhy = (f) => {
            if (!f.bundle && contentConfirms(f)) return 'its text is in the file';
            const moved = shiftedConfirms(f);
            if (moved) return `its text is in the file${shiftWords(moved.shift)}`;
            // A loose sidecar the text cannot confirm STAYS - whether the probe ran and found no such text, or could not run at all. A failed probe must never
            // hand the unlink to the resemblance instead: the same file whose marker names the sidecar can make the probe fail (one text cue past the
            // extractor's 1 MiB event buffer exits 190), so a forged marker plus a forced failure would delete a sidecar that was never embedded anywhere.
            if (!f.bundle) return '';
            if (hashes === undefined) hashes = embeddedTextHashes(embedded);
            const b = bundleContent(f);
            // A bundle whose subtitle WAS read out fails closed the same way: with the file's probe failed (hashes null) its content cannot be compared, and
            // the resemblance is exactly what that forced failure would hand the unlink to. Only a bundle that cannot be read out falls back to metadata.
            if (b && b.sha1) return hashes && bundleInFile(f, hashes.values()) && bundleFontsInFile(f) ? 'its subtitle is in the file' : '';
            return metadataMatchesEmbedded(f, embedded, anyFont, mp4Target) ? 'the file carries a matching subtitle' : '';
        };
        // A listed sidecar outside only_languages: the import skipped it before weighing what its name gives, so its name may be the only record of a title or
        // language the track lacks - it stays, said so. The caption sidecar (und, at the captioned video's index) is the import's own, in scope whatever the
        // list says.
        const captionAt = primaryVideo(streamList)?.index;
        const outOfScope = (f) => !!langFilter && !langFilter.has(langMatchKey(f.lang)) && !(f.index === captionAt && langKey(f.lang || 'und') === 'und');
        let deleted = 0; let log = '';
        for (const f of scan.rels.map(parseSidecarRel).filter(Boolean).filter((x) => marked.has(x.rel))) {
            if (outOfScope(f)) {
                log += `☒[only_languages=${logSafe(inputs.only_languages)}] Keeping ${logSafe(f.rel)}: ${logSafe(f.lang)} is not in the list, so no`
                    + ' import weighed what its name gives - add it to the list, or delete the sidecar\n';
                continue;
            }
            const why = confirmedWhy(f);
            // A bundle an earlier version imported early (earlyImportOf) is the correctly timed copy of that track's subtitle, and stays, said so.
            const early = !why && f.bundle && hashes ? earlyImportOf(f, [...hashes.keys()]) : null;
            if (early) {
                log += `☒${streamTag(early.index)}[${delReason}] Keeping ${logSafe(f.rel)}: this track holds its subtitle with every cue ${earlyWords(early)}`
                    + " before the bundle's (imported early by an earlier sub_worker version), so the bundle is the correctly timed copy - the import's line"
                    + ' says how to repair the track\n';
                continue;
            }
            // A bundle whose subtitle is in the file but not every font it carries stays, naming them: they may exist nowhere else - an import that could not
            // compare them, or one an earlier version made, left a file holding fonts of its own without them.
            if (!why && f.bundle && hashes && bundleInFile(f, hashes.values())) {
                const lacking = fontsLacking(f);
                log += `☒[${delReason}] Keeping ${logSafe(f.rel)}: its subtitle is in the file, but ${lacking
                    ? `the file does not hold its ${fontWords(lacking)} - deleting the bundle would lose ${lacking.length > 1 ? 'them' : 'it'}`
                    : "its fonts could not be compared with the file's - it stays rather than risk them"}\n`;
                continue;
            }
            // A WebVTT imported unchanged whose <b>, <i> or <u> carries a class, and whose text a track holds at its own times with only its tags taken out,
            // went in through an ffmpeg that dropped them: 7.1.4 took such a tag out of a cue bound for mov_text, style and all, which this one keeps, so its
            // round trip is not that track's text (the import settles it - readOtherwise). It stays, naming what deleting it would lose. Any other shape -
            // a re-time, a conversion that moved the cues - stays unverified.
            if (!why && sidecarContent(f)?.classed && hashes && unchangedImport(f) && untaggedHeld(f)) {
                log += keepForLossLine(f.rel, sidecarContent(f).loss[mp4Target ? 'mp4' : 'any'] || 'its WebVTT class tags, style and all');
                continue;
            }
            if (!why) {
                log += `☒[${delReason}] Marker lists ${logSafe(f.rel)} but nothing in the file is confirmed to be it${
                    hashes === null ? " (the file's subtitle text could not be read)" : ''} - not deleting (unverified)\n`;
                continue;
            }
            const moved = shiftedConfirms(f);
            const how = moved ? moved.how : contentConfirms(f);
            const held = how === 'text' ? sidecarContent(f)?.sha1 : (how === 'roundtrip' ? sidecarRoundTripHash(f, mp4Target) : null);
            const holders = moved ? embedded.filter((s) => s.index === moved.index) : held ? embedded.filter((s) => hashes?.get(s.index) === held) : [];
            const loss = deletionLoss(f, how, mp4Target, holders);
            // A role the output stores that no track holding the text shows was taken after the import - by a later removal or retitle - not dropped by it.
            const taken = rolesUnshown(f, holders).some((t) => storedTokens(nameRoles(f)).includes(t));
            if (loss) { log += keepForLossLine(f.rel, loss, !taken); continue; }
            try {
                fs.unlinkSync(libPathOf(f.rel)); deleted += 1;
                log += `☑[${delReason}] Deleted sidecar (${why}): ${logSafe(f.rel)}\n${originalLostLine(f, holders)}`;
            }
            catch (e) { log += `☒[${delReason}] Could not delete sidecar ${logSafe(f.rel)}: ${logPath(e && e.message ? e.message : e)}\n`; }
        }
        log += deleteSpentSubtitleList(delReason, marked);
        return { deleted, log };
    };

    if (isPostProcessing) {
        // Only the import workflow ends in a deletion. In extract mode this pass must do nothing at all: extract WRITES the sidecars, and with
        // remove_source off the embedded subtitles stay too - so a stale marker from an earlier import would confirm against those still-embedded
        // streams and delete the sidecar that was just written.
        if (action !== 'import') return skip(`☑[action=${action}] Nothing for post-processing to do outside import\n`);
        if (!removeSource) return skip('☑[remove_source=false] Imported sidecars left on disk\n');
        const probed = probeCurrentFile();
        if (!probed) return skip('☒[remove_source=true] Cannot read the accepted file to confirm what is embedded - every sidecar is left in place\n');
        const { log } = deleteImportedSidecars(probed.streams, probed.tags, isMp4);
        return skip(log ? `☑[remove_source=true] Working in ${logPath(workLibDir())}\n${log}`
            : `☑[remove_source=true] No imported sidecar is waiting to be removed\n`);
    }
    // ====== END POST-PROCESSING ======

    // ====== SUBTITLE METADATA / RETAG ARGS ======
    // The one rule for writing a subtitle language into the output container: mp4 folds to /T (to6392T), mkv keeps the sidecar spelling (normSidecarLang),
    // and mov goes through movLangCode - MOV_LANG in the shared 'mov language table' section has the why. langWritten is that spelling, the one the next
    // pass reads (bar a code the .mov table stores under none, which every Expected results line reads back as none through movLangReadBack), so every view
    // of a written track takes it (the Expected results stand-ins, a fold's kept sidecar name, the import, fold and retag lines); langMetaValue escapes it.
    const langWritten = (l) => (dstContainer === 'mov' ? movLangCode(l) : isMp4 ? to6392T(l) : normSidecarLang(l));
    const langMetaValue = (l) => escMeta(langWritten(l));
    // Everything this plugin writes onto a subtitle stream, for ONE stream. Two callers reach it - the duplicate fold below and the sidecar-metadata retune -
    // and they must agree on both load-bearing rules: outIdx is the position among the SURVIVING subtitle streams, which is what -map 0 minus the drops
    // leaves; and an empty disposition set is written as the explicit 0 sentinel rather than omitted, or a flag the fold dropped would silently come back.
    // A null title writes none (the mp4 retune; the shared name carry restates the track's own); handler is the one titleMetaArgs writes beside it.
    const retagOne = (outIdx, lang, title, disp, handler) => ` -metadata:s:s:${outIdx} "language=${langMetaValue(lang)}"`
        + (title === null ? '' : titleMetaArgs('s', outIdx, title || '', dstContainer, handler))
        + ` -disposition:s:${outIdx} ${disp.length ? disp.join('+') : '0'}`;
    // The handler a fold writes beside its title on an mp4-family output: the shared handlerFor, so a handler naming a role the folded title lacks stays
    // (null - nothing written, the title restated beside it) exactly as the name carry would leave it; undefined off the mp4 family, which has no handler.
    // Measured on a keeper named "SDH" in its handler and "English" in udta: "English" written over the handler takes the role out of the file and out of
    // the sidecar's name.
    const foldHandler = (st, title) => (isMp4Family(dstContainer) ? handlerFor(st, title || '', dstContainer) : undefined);
    // Flush a folded tag set into output-side args. Each branch passes its own survivor list, since extract subtracts its extract removals as well as the
    // dedupe drops.
    const titleWritten = new Set();   // sources this run titles itself (retagArgs / the retune), which mp4NameCarryArgs leaves alone
    // A keeper is titled by this run only where its retag writes a name - a title, or a handler beside one the box refuses; a non-ASCII .mov title beside
    // the track's own role handler writes neither, and the shared carry then restates the box from that handler.
    const retagArgs = (retag, survivingSubs) => {
        let args = '';
        for (const r of retag || []) {
            const outIdx = survivingSubs.findIndex((x) => x.index === r.index);
            if (outIdx < 0) continue;
            const one = retagOne(outIdx, r.lang, r.title, r.disp, foldHandler(survivingSubs[outIdx], r.title));
            if (/ "(title|handler_name)=/.test(one)) titleWritten.add(r.index);
            args += one;
        }
        return args;
    };
    // A source stream as retagArgs restamps it with `retag`: the folded language as written (langWritten), title and flags (ffmpeg flag names, so they make the
    // disposition object as they are), and on an mp4-family output the handler foldHandler gives beside that title, where a non-ASCII .mov title lives alone -
    // except in the full form, for a keeper remove_source takes out of the file, whose title stays as folded. extract names a keeper's sidecar from it and
    // foldedView shows it, so a role word only the folded title or the kept handler carries is promised where the next pass reads it.
    const foldedStream = (retag, st, full = false) => {
        const rt = (retag || []).find((r) => r.index === st.index);
        if (!rt) return st;
        const tags = { ...(st.tags || {}), language: langWritten(rt.lang), title: rt.title };
        const handler = foldHandler(st, rt.title);
        if (typeof handler === 'string') tags.handler_name = handler;
        if (!full && !titleBoxTakes(rt.title, dstContainer)) tags.title = nameTextOf(getTagCI(tags, 'handler_name'));
        return { ...st, tags, disposition: Object.fromEntries(rt.disp.map((f) => [f, 1])) };
    };
    // foldedStream as the next pass reads it, on an Expected results line: its index still joins the source's mediaInfo, whose Title holds the title the fold
    // replaced, so its role fields are the title the box holds, the handler beside it and its two descriptions, each read on its own (readBackFieldsOf;
    // measured: a keeper whose role was only in an mkv DESCRIPTION tag read /commentary on the next pass). A folded title the .mov box refuses reads as the
    // handler alone (measured: a refused 'Ünïcødé Commentary' beside a kept 'SDH' handler promised /commentary; the next pass read /sdh).
    const foldedView = (retag, st) => {
        const f = foldedStream(retag, st);
        return f === st ? st : { ...f, readBackRoleFields: readBackFieldsOf(f, getTagCI(f.tags, 'handler_name') || '', f.tags.title || '', dstContainer) };
    };
    // deduplicate=enabled_checkmedia: the same duplicate test turned on the file's OWN tracks. Two subtitle streams holding identical text are one subtitle
    // stored twice, however their tags read, and this is the only place in the plugin that removes a subtitle the user did not ask to extract - which is why it
    // is its own opt-in value rather than part of enabled_only_sidecar. The survivor is chosen by the sidecar groups' rule: lowest source index wins, and it
    // inherits the union of the group's flags, the first real language any member carries and the first title with which it keeps every role their names give
    // (below) - identical text, every tag folded onto the keeper, so nothing is lost. Returns the source indices to drop and, only when the union differs from
    // what the keeper already has, the metadata to restamp it with. Titles rank as mediaTitleFor ranks them within one track: every title a member holds
    // outside its handler (titleOutsideHandler: an mkv title tag, the udta part of an mp4 or mov mediaInfo Title), even one equal to its handler, ahead of
    // every named handler - so a release name in the keeper's HANDLER_NAME never displaces a duplicate's real title ('English SDH', whose SDH role would go
    // with it), and a keeper titled as its handler names keeps that title rather than take a duplicate's. The fold's line names it as the output holds it
    // (foldedStream: a non-ASCII .mov title reads as the handler), in escMeta's form ('Say "Hi"' is written and named "Say 'Hi'").
    const dedupeEmbeddedSubs = (subs) => {
        const hashes = dedupeStreams && embeddedTextHashes(subs);
        const out = { dropIdx: [], retag: null, log: '' };
        if (!hashes) return out;   // another deduplicate value, or the probe could not run: nothing is proven and nothing is removed
        // An EMPTY track goes first, and on the same evidence: the read that hashes the others also shows which ones decoded to nothing. A player still
        // lists such a track and shows the viewer nothing, so it is worth keeping only in the sense that a blank page is. Nothing is lost by removing it -
        // there is no content to keep and, unlike a duplicate, no survivor to fold the tags onto. "Could not read the track" is NOT empty (see the catch
        // in embeddedTextHashes): an unreadable stream never enters this set, so a failed probe leaves every subtitle alone.
        for (const s of subs) {
            if (!embeddedEmptyIdx.has(s.index)) continue;
            out.dropIdx.push(s.index);
            out.log += `☐${streamTag(s.index)}[deduplicate=enabled_checkmedia] Removing this subtitle stream - it carries no subtitle text at all\n`;
        }
        if (hashes.size < 2) return out;
        const byHash = new Map();
        for (const s of subs) { const h = hashes.get(s.index); if (!h) continue; if (!byHash.has(h)) byHash.set(h, []); byHash.get(h).push(s); }
        for (const g of byHash.values()) {
            if (g.length < 2) continue;
            const ordered = g.slice().sort((a, b) => a.index - b.index);
            const keep = ordered[0]; const drop = ordered.slice(1);
            // `default` is the one flag NOT unioned: it says which track a player should pick, not what the subtitle IS, so this plugin never tracks it
            // (see DISPOSITIONS). Folding it would let a duplicate hand the survivor a default flag it never had, silently changing what plays - so the
            // keeper simply keeps its own, and the disposition write below, which replaces the whole set, neither invents nor strips it.
            const disp = new Set(ordered.flatMap(activeDispositions));
            disp.delete('default');
            if (keep.disposition?.default === 1) disp.add('default');
            const lang = ordered.map((s) => resolveLang(s) || '').find((l) => l && l !== 'und') || (resolveLang(keep) || 'und');
            // The roles a remux leaves each copy, read as the next pass reads it (foldedView: the title written, beside the handler and descriptions it
            // keeps), by rolesIn. The kept title is the first, in the ranking above, that leaves the keeper every one of them; with none, the group is not
            // folded, since removing a copy would lose a role the file keeps without it.
            const readsAs = (s, t) => rolesIn(foldedView([{ index: s.index, lang, title: t, disp: [...disp] }], s).readBackRoleFields);
            const roles = new Set(ordered.flatMap((s) => readsAs(s, titleOutsideHandler(s) || mediaTitleFor(s))));
            const titles = [...ordered.map((s) => titleOutsideHandler(s)), ...ordered.map((s) => mediaTitleFor(s))].filter(Boolean);
            const namesAll = (t) => { const got = readsAs(keep, t); return [...roles].every((r) => got.includes(r)); };
            const title = (titles.length ? titles : ['']).find(namesAll);
            if (title === undefined) {
                const named = [...new Set(titles)].map((t) => `'${logSafe(t)}'`).join(', ') || 'none';
                out.log += `☑${streamTag(keep.index)}[deduplicate=enabled_checkmedia] Keeping ${drop.length} duplicate subtitle stream${
                    drop.length === 1 ? '' : 's'} (${drop.map((s) => `s${s.index}`).join(', ')}) - identical in text to this one, but no one of their`
                    + ` titles (${named}) keeps every role their names give, and removing one would lose a role\n`;
                continue;
            }
            out.dropIdx.push(...drop.map((s) => s.index));
            out.log += `☐${streamTag(keep.index)}[deduplicate=enabled_checkmedia] Removing ${drop.length} duplicate subtitle stream${
                drop.length === 1 ? '' : 's'} (${drop.map((s) => `s${s.index}`).join(', ')}) - identical in text to this one\n`;
            const keepDisp = new Set(activeDispositions(keep));
            const sameDisp = sameDispositions(keepDisp, disp);
            if (sameDisp && mediaTitleFor(keep) === title && langKey(resolveLang(keep) || 'und') === langKey(lang)) continue;
            const entry = { index: keep.index, lang, title, disp: [...disp] };
            out.retag = (out.retag || []).concat([entry]);
            const written = foldedStream([entry], keep).tags;
            out.log += `☐${streamTag(keep.index)}[deduplicate=enabled_checkmedia] Folding the removed streams' tags onto it (${
                [logSafe(written.language), logSafe(escMeta(written.title)), ...disp].filter(Boolean).join(' ')})\n`;
        }
        return out;
    };
    // ====== END SUBTITLE METADATA / RETAG ARGS ======

    // ====== PRESET ASSEMBLY + SUMMARY ======
    // Every container-global -metadata write the run queues, recorded where it is built so commitPreset hands mp4TagPlan exactly what the preset sets. A run
    // commits at most one preset, so one record serves it; a write built on a path that then skips is never committed and so never read.
    const globalWrites = {};
    const leftOut = new Set();   // indexes of the streams the committed preset's container will not hold - see outputView
    const unmapped = [];         // the streams the committed preset leaves out of its map - see outputView
    let manualDisposition = false;   // whether the committed preset writes any -disposition (carriesDisposition) - see outputView
    let captionsRestated = new Set();   // the subtitles commitPreset restated as hearing_impaired (captionsRestate) - see outputView
    const keptCovers = [];           // the Matroska covers the committed preset attaches again from a staged copy (stageMatroskaCovers) - see outputView
    const coverTracks = [];          // the covers the committed preset copies as tracks (stageMatroskaCovers' asTrack) - see outputView
    let carried = (s) => s;          // a name the committed preset's carry moves into the handler alone, read back as that handler - see outputView
    let ccStripAt = null;            // { index, removed } of a caption strip the committed preset makes - see ccStripArg
    const dropMaps = (indices) => [...indices].map((i) => ` -map -0:${i}`).join('');   // a negative map per dropped input index, in the order given
    // Captions are removed from the VIDEO BITSTREAM, not from a stream list, so the removal is a bitstream filter rather than a -map exclusion. It keeps
    // every picture on H.264 only: remove_types takes NAL unit types and the numbering is CODEC-SPECIFIC, so 6 is SEI on H.264 but a VCL slice type on HEVC,
    // where the same filter would delete picture data (ccStripRefusal decides which sources may take it).
    const H264_SEI_NAL_TYPE = 6;
    // The filter is addressed by the caption video's position among the OUTPUT's video streams, so it is built in commitPreset, once the streams the main
    // output leaves out are known: a stream the pass removes, an uncopyable data track, and a Matroska cover attached again from a staged copy. ccVideo is
    // chosen past any cover art (isCoverArt), so the two disagree exactly when an image "video" track precedes the real one - a layout ffmpeg itself produces
    // in Matroska, which writes the cover as a plain video track. Counted from the source alone, a re-attached cover shifted the filter onto nothing
    // (measured: -bsf:v:1 on a cover-first mkv left all 4 A53 frames in place while the tag said `removed`). filter_units accepts no image codec: fed a
    // png it does not warn or skip, it fails to INITIALISE and takes the whole output down (exit 234), killing the sidecars written as earlier outputs of
    // that same run. A cover kept as a track stays mapped and counts.
    const ccStripArg = (videoIdx, gone) => {
        const vPos = streams.filter((s) => codecTypeOf(s) === 'video' && !gone.has(s.index)).findIndex((s) => s.index === videoIdx);
        return vPos < 0 ? '' : ` -bsf:v:${vPos} filter_units=remove_types=${H264_SEI_NAL_TYPE}`;
    };
    const globalMetaArg = (key, value) => {
        globalWrites[key] = value;
        return ` -metadata "${key}=${value}"`;
    };
    // Commit a built output-side arg string as the run: leave out any data track the container cannot copy (mp4UncopyableStreams), append the DV strict flag,
    // then the one -movflags (mp4MovflagsArg), then the universal output options - and set response.processFile, Tdarr's go/no-go switch, so calling this
    // IS the commit point for the whole run. Shared by the extract and import branches so their tails can't drift. Without the use_metadata_tags in that
    // -movflags an mp4-family mux drops every custom global tag, so it is what keeps a sibling's awk_* marker (awk_video/awk_recovered) through a -c copy
    // and lands this plugin's own awk_sub_worker and awk_cc at all - without it an mp4 marker silently vanishes and the next pass re-imports every sidecar
    // it should have skipped. list is the main output's stream list in its order (source streams less every removal, imports appended), which the name
    // carry reads.
    const commitPreset = (out, list = streams) => {
        // Every preset here copies the subtitles, and one ffmpeg cannot name that the main output's container refuses (unnamedSubsRefused) takes the whole
        // run down, each sidecar output of it left at 0 bytes, so none is emitted.
        const noCodec = unnamedSubsRefused(dstContainer, list);
        if (noCodec.length) {
            failFile(`${unnamedSubStop(noCodec, dstContainer)}; nothing was extracted or imported`);
        }
        // The -strict level either -c copy remux needs (mp4StrictArg has its reasons). Only subtitle streams - and, on a bundled extract, their font
        // attachments - are ever added or dropped here, so every audio/video stream is copied and the copied-subset argument stays at its default; that
        // includes any cover art, which is why every mapped stream is offered to the cover check.
        // The drops come last: a negative -map undoes the earlier `-map 0` for just that stream - an uncopyable data track, and a Matroska cover the main
        // output attaches again from a staged copy or drops (stageMatroskaCovers, which runs only for a remux this run makes for its own reasons) - then a
        // caption strip, addressed past them (ccStripArg); the -attach arguments close the main output's option group, after any sidecar output ahead of
        // it in `out`.
        const uncopyable = mp4UncopyableStreams(dstContainer, streams);
        const staged = stageMatroskaCovers(dstContainer, matroskaCovers(dstContainer, streams), file.file, otherArguments, streams);
        keptCovers.push(...staged.kept);
        coverTracks.push(...staged.asTrack);
        // Every video in source order, for mp4TimecodeArgs, dvCopyFourccArgs and colourRestateArgs.
        const mapped = streams.filter((s) => !uncopyable.includes(s) && !staged.leaveOut.includes(s));
        const outGone = [...uncopyable, ...staged.leaveOut].map((s) => s.index);
        // The file's own streams this write keeps, for the loss lines below.
        const keptSrc = list.filter((s) => mapped.includes(s));
        // Into Matroska, each webvtt track the file already holds is copied through VTT_EMPTY_CUE_DROP on its own subtitle slot - its place among the
        // subtitles `list` keeps, the imports last, each of which carries the filter already - so an empty-cue block an earlier import left is not written
        // again, and the next sub_worker write of a file holding one takes it out.
        const subsOut = list.filter((s) => codecTypeOf(s) === 'subtitle' && (mapped.includes(s) || !streams.includes(s)));
        const vttDrop = !isMatroskaFamily(dstContainer) ? '' : subsOut.map((s, k) => (streams.includes(s) && codecNameOf(s) === 'webvtt'
            ? ` -bsf:s:${k} ${VTT_EMPTY_CUE_DROP}` : '')).join('');
        // A captions-only subtitle restated as hearing_impaired on this write into Matroska (captionsRestate), on its slot among `list`'s subtitles, capt.args
        // being `out` with it in; a track the import retags or brings in is written its whole flag set in `out`, which decides it.
        const capt = captionsRestate(dstContainer, subsOut, out);
        captionsRestated = capt.restated;
        response.infoLog += capt.log;
        let full = capt.args + dropMaps(outGone) + vttDrop + (ccStripAt ? ccStripArg(ccStripAt.index, new Set([...ccStripAt.removed, ...outGone])) : '')
            + mp4StrictArg(dstContainer, streams) + dvCopyFourccArgs(dstContainer, mapped) + movLangRespellArgs(dstContainer, streams)
            + mp4TimecodeArgs(dstContainer, mapped) + mp4NameCarryArgs(dstContainer, list.filter((s) => mapped.includes(s)), titleWritten)
            + colourRestateArgs(mapped) + matroskaCoverArgs(staged.kept) + creationTimeArg() + tsServiceArgs(dstContainer);
        carried = mp4NameCarryView(dstContainer, list.filter((s) => mapped.includes(s)), titleWritten);
        const tagPlan = mp4TagPlan(dstContainer, file.ffProbeData.format?.tags, globalWrites);
        full += mp4MovflagsArg(dstContainer, tagPlan);
        full += globalOutputOpt + outputMuxerArg(dstContainer);
        response.preset = `<io>${full}`;
        response.processFile = true;
        manualDisposition = carriesDisposition(full);
        response.infoLog += mp4UncopyableLog(dstContainer, uncopyable, mapped) + matroskaCoverLog(staged)
            + mp4TagPlanLog(tagPlan, dstContainer, mapped) + mp4TimecodeLog(dstContainer, mapped)
            + mp4NameCarryLog(dstContainer, list.filter((s) => mapped.includes(s)), titleWritten) + dvCopyFourccLog(dstContainer, mapped)
            + colourRestateLog(mapped) + dvCopyLossLine(dstContainer, mapped) + movDvLossLine(dstContainer, mapped)
            + roleLossLine(dstContainer, list.filter((s) => mapped.includes(s))) + sphericalLossLine(dstContainer, mapped)
            + stereoLossLine(dstContainer, mapped) + mkvCllLossLine(mapped) + copyUnnamedLines(dstContainer, mapped)
            + movLangRespellLog(dstContainer, list.filter((s) => mapped.includes(s) || !streams.includes(s)))
            + webmAttachmentLossLines(dstContainer, keptSrc) + coverFlagLossLines(dstContainer, keptSrc) + mebxLossLines(dstContainer, mapped)
            + regionLossLines(dstContainer, keptSrc) + chapterLossLine() + tagLevelLossLine(dstContainer) + tsServiceLossLine(dstContainer);
        const goneData = mp4LostData(uncopyable, mapped);
        for (const s of [...goneData, ...mp4CoversLost(tagPlan, dstContainer, mapped), ...staged.leaveOut]) leftOut.add(s.index);
        if (dstContainer === 'webm') for (const s of mapped.filter((x) => codecTypeOf(x) === 'attachment')) leftOut.add(s.index);
        unmapped.push(...uncopyable);
    };
    // The stream list as the committed output will actually hold it, in its order - every Expected results line goes through this, so a stream the container
    // cannot hold is not promised under the line that reports it left out, a track the muxer rebuilds or creates (mp4CreatedTracks) is listed after the
    // imported subtitles and a kept cover after those (mp4RebuiltLast), and the flags are the ones the output is read back with (readBackDispositions). A
    // Matroska cover attached again goes after all of it, attachments included - an attachment stream in the command, outside ffmpeg's default rule - and
    // on Matroska every track reads back ahead of every attachment, as its demuxer reports them: an imported subtitle ahead of the fonts already there.
    // asWritten maps each listed stream to the one the command writes (foldedView), after the source streams have been placed by identity, and a name the
    // carry moves into the handler alone reads back as that handler (mp4NameCarryView, by source index, so after readBackDispositions' copies).
    const outputView = (list, asWritten = (s) => s) => {
        const kept = list.filter((s) => !leftOut.has(s.index));
        const isAttachment = (s) => codecTypeOf(s) === 'attachment';
        const shown = isMatroskaFamily(dstContainer) ? [...kept.filter((s) => !isAttachment(s)), ...kept.filter(isAttachment)] : kept;
        return readBackDispositions(dstContainer, coverTracksAsRead(mp4RebuiltLast(dstContainer, shown, unmapped,
            mp4CreatedTracks(dstContainer, shown.filter((s) => !unmapped.includes(s)))), coverTracks).map(asWritten), manualDisposition, undefined, undefined,
            captionsRestated).map(carried)
            .concat(keptCovers.map(keptCoverStream));
    };
    // Every commit ends the same way: the preset, then the Expected results line - right only once commitPreset has filled leftOut - then the response.
    // A write that would copy a stream the container refuses (copyRefusedSkipLine) or lose one it copies (CONTAINER_LOSES_COPY) is skipped instead:
    // the file-API route meets those checks only here (see the guards). `said` holds ☐ lines printed only once the write is certain.
    const commitWithExpected = (out, list, asWritten, said = '') => {
        const lost = copyRefusedSkipLine(dstContainer, list) || copyLostSkipLine(dstContainer, list);
        if (lost) return skip(lost);
        response.infoLog += said;
        commitPreset(out, list);
        response.infoLog += `☑Expected results: ${summariseAll(outputView(list, asWritten)
            .map((s) => dvbUnnamedReadBack(dstContainer, movLangReadBack(dstContainer, dvCopyReadBack(dstContainer, s)))))}\n`;
        return response;
    };

    // Synthetic stream so a not-yet-muxed sidecar renders through summariseStream in the expected-results line. It stands in for the RESULT, so `mp4` names the
    // codec the mux is about to produce, not the one the sidecar arrived as: an mp4-family target transcodes every text sidecar to mov_text, and reporting
    // the source codec would have the two halves of one run disagree - the same file re-read on the next pass summarises that track as mov_text. The .ass
    // case is why it is worth more than tidiness: a loose styled sidecar is not filtered out for mp4 (only .mks BUNDLES are), so it is silently flattened
    // into mov_text and losing its styling while the log says [sub:eng ass].
    const sidecarToStream = (f, mp4) => {
        // A bundle always carries a styled subtitle, and can never reach an mp4 target. Every other sidecar is the codec ffmpeg imports it as (sidecarCodec).
        const codec = f.bundle ? 'ass' : (mp4 ? 'mov_text' : sidecarCodec(f));
        const disposition = {};
        for (const t of tokensOf(f)) if (dispFfOf(t)) disposition[dispFfOf(t)] = 1;
        // The title as the import writes it (titleMetaArgs): on an mp4-family output beside the same handler, which is all a .mov keeps of a non-ASCII one.
        const tags = { language: langWritten(f.lang), title: f.title, ...(mp4 ? { handler_name: handlerNameFor(f.title, dstContainer) } : {}) };
        return titleReadBack({ codec_type: 'subtitle', codec_name: codec, index: -1, tags, disposition }, dstContainer);
    };

    // ====== END PRESET ASSEMBLY + SUMMARY ======

    try {
        response.infoLog += `☐Input streams: ${summariseAll(streams)}\n`;
        response.infoLog += trackNamesUnreadLine(streams);
        // An unmapped node with method_unmapped=error cannot import at all - there is no way to discover sidecars. Fail HERE, before the caption plan pays the
        // A53 caption probe and a remote existence round-trip it would only discard, since every requeue would otherwise re-pay them before quarantining.
        if (action === 'import' && isUnmappedNode && unmappedMode === 'error') {
            failFile('[method_unmapped=error] This node is unmapped and cannot see the library to find sidecars - '
                + 'set method_unmapped to mount or text_file, or run import on a node that shares the library filesystem');
        }

        // ====== EMBEDDED CLOSED CAPTIONS: PER-FILE PLAN ======
        // Answered once, ahead of both action branches, because both ask the same two questions: is there caption data worth the decode, and
        // where would it land? Everything that can end the question cheaply is checked before the probe, and the probe before the decode.
        // Returns a job only when there is real work; otherwise a note saying why not, so an enabled setting never passes in silence.
        const ccVideo = primaryVideo(streams);   // the video video_clean encodes and checks this read's fingerprint against
        // The memos that make this converge (the closed-caption handoff section). Tdarr re-runs the stack until every plugin skips, so an answer already paid
        // for must never be paid again.
        const ccTokens = ccTokensOf(file.ffProbeData.format?.tags);
        const ccHas = (t) => ccTokens.includes(t);
        // A read video_clean withdrew: its fingerprint with neither read token beside it, the shape only video_clean's clear pass writes.
        const ccWithdrawn = !!ccFpOf(ccTokens) && !ccHas(CC_TOKENS.decoded) && !ccHas(CC_TOKENS.decoded2);
        // The A53 caption probe as every caption site spells it - the __awkCap test-injection contract plus the ffprobe-path derivation, defined once so a
        // hardening of either cannot land at one site and not the other - memoised, since the plan, the judge and both strip blocks may each ask. An injected
        // 'unknown' stands for a probe that could not run, and 'probe' lets it run, the harness answering its spawn.
        let ccProbeMemo;
        const ccProbeVerdict = () => {
            if (ccProbeMemo !== undefined) return ccProbeMemo;
            const inj = otherArguments && otherArguments.__awkCap;
            ccProbeMemo = inj && inj.captions === 'unknown' ? 'unknown'
                : probeA53Captions(file.file, deriveFfprobePath(ffmpegPathOf(otherArguments)), ccVideo ? ccVideo.index : undefined,
                    inj && inj.captions !== 'probe' ? inj.captions === true : undefined);
            return ccProbeMemo;
        };
        // The digest of the video this pass reads (the video fingerprint section), read at most once: the fp token a field-1 read writes, and what a stale
        // check compares. A failed read writes fp:<id8>.x - the binding then holds the stream's identity alone - with no line.
        let ccDigestMemo;
        const ccDigest = () => {
            if (ccDigestMemo === undefined) {
                ccDigestMemo = videoDigest(String(file._id || file.file), deriveFfprobePath(ffmpegPathOf(otherArguments)), ccVideo.index,
                    FINGERPRINT_TIMEOUT_MS);
            }
            return ccDigestMemo;
        };
        const ccFpToken = () => `${CC_FP_PREFIX}${fpText(ccVideo, ccDigest())}`;
        // Why the read on record no longer describes this video ('' while it does, or when nothing is checked), memoised. Asked only under remove_source - the
        // one setting under which this plugin takes a destructive caption step on a read's word - and only where field 1's read is on record.
        let ccStaleMemo = null;
        const ccReadStaleWhy = () => {
            if (ccStaleMemo === null) {
                ccStaleMemo = !removeSource || !(ccHas(CC_TOKENS.decoded) || ccHas(CC_TOKENS.decoded2)) ? ''
                    : ccFpStaleWhy(ccTokens, ccTokensOf(otherArguments?.originalLibraryFile?.ffProbeData?.format?.tags), ccVideo, ccDigest);
            }
            return ccStaleMemo;
        };
        // The copy strip's keyframe gate. Filtering the SEI out also removes the recovery-point SEI that marks an open-GOP or intra-refresh H.264 keyframe: the
        // stripped file's own index survives, but the next remux re-derives keyframes from IDR or recovery points and keeps only the IDRs (a real ATSC capture
        // went from 56 to 14 keyframe packets and Matroska cues after one more -c copy). So the copy strip runs only where every key packet among the first
        // CC_GOP_PACKETS is an IDR, and at least two were seen. One ffmpeg spawn traces the NAL headers (30-176 ms on the corpus). Two traps, both measured and
        // load-bearing: the filler NALs (type 12) are removed FIRST - a Blu-ray stream's filler is traced one byte per line (2.4 GB of stderr for 400 packets
        // on pcm_5.1.m2ts) - and the non-IDR slices are NOT (remove_types=1 drops whole packets, so -frames:v no longer bounds the read: 268 MB, exit 255). The
        // trace grows with the slices per picture (0.6 / 4.2 / 16.7 / 35.3 MB at 1 / 8 / 32 / 68), hence the 128 MiB ceiling, and an overflow is named as such.
        // The harness answers from __awkCap.gop ({ stderr, status, error }, through the same parse) and never spawns; with no gop key the check passes.
        const CC_GOP_PACKETS = 400;
        const CC_GOP_MAX_BYTES = 128 * 1024 * 1024;
        const CC_GOP_TIMEOUT_MS = 60000;
        // The trace's verdict: a line holding '] Packet: ' opens a packet ('key frame' in it marks a key packet), and a line ending in nal_unit_type's
        // value 5 marks an IDR slice in the open one; a NAL traced before the first packet belongs to the stream's extradata.
        const ccGopVerdict = (stderr) => {
            let keys = 0; let nonIdr = 0; let open = null;
            const close = () => { if (open && open.key) { keys += 1; if (!open.idr) nonIdr += 1; } };
            for (const line of String(stderr || '').split(/\r?\n/)) {
                if (line.includes('] Packet: ')) { close(); open = { key: line.includes('key frame'), idr: false }; }
                else if (open && / nal_unit_type\s+\d+ = 5\s*$/.test(line)) open.idr = true;
            }
            close();
            if (keys < 2) return `fewer than two keyframes in its first ${CC_GOP_PACKETS} frames`;
            return nonIdr ? 'its keyframes are not all IDR frames, and removing the SEI would take its seek points with it' : '';
        };
        // The other SEI messages the strip removes with the captions (filter_units=remove_types=6 drops every SEI NAL), as the trace names their payload
        // types: a display orientation (47) and a frame packing arrangement (45) - a rotated or stereo 3D H.264 - both read back gone from the frames after
        // the strip (jellyfin-ffmpeg 8.1.2, 2026-12-05/06). Read by ccGopRefusal, said by ccStripOrDefer.
        const CC_SEI_SIGNALS = { 45: 'frame-packing (stereo 3D)', 47: 'display orientation' };
        let ccSeiLost = [];
        const ccGopRefusal = () => {
            const inj = otherArguments && otherArguments.__awkCap;
            let r = inj ? inj.gop : null;
            if (inj && !r) return '';
            if (!inj) {
                try {
                    r = spawnSync(ffmpegPathOf(otherArguments), ['-hide_banner', '-nostats', '-v', 'info', '-i', String(file._id || file.file), '-map',
                        `0:${ccVideo.index}`, '-c', 'copy', '-frames:v', String(CC_GOP_PACKETS), '-bsf:v', 'filter_units=remove_types=12,trace_headers',
                        '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: CC_GOP_MAX_BYTES, timeout: CC_GOP_TIMEOUT_MS, killSignal: 'SIGKILL' });
                } catch (e) { r = { error: e }; }
            }
            if (r && r.error && r.error.code === 'ENOBUFS') return 'its keyframe check produced more output than this node allows';
            if (!r || r.error || r.status !== 0) return 'its keyframes could not be checked';
            const types = new Set([...String(r.stderr || '').matchAll(/ last_payload_type_byte\s+\d+ = (\d+)\s*$/gm)].map((m) => Number(m[1])));
            ccSeiLost = Object.keys(CC_SEI_SIGNALS).filter((t) => types.has(Number(t))).map((t) => CC_SEI_SIGNALS[t]);
            return ccGopVerdict(r.stderr);
        };
        // Why this plugin's own -c copy pass may not filter the captions out of this video ('' when it may), memoised. The HDR test is the summary's own
        // isHdrVideo, widened by HDR_Format_Compatibility so it can never be narrower than the plugin's notion of HDR - and that is load-bearing: the filter
        // deletes EVERY SEI NAL, and HDR10's static metadata (mastering-display colour volume, MaxCLL/MaxFALL) lives in exactly those, so a narrower guard
        // silently un-HDRs a file on a -c copy pass while the log still prints `hdr`. Dolby Vision is checked independently of the HDR tests and that is
        // load-bearing, not belt-and-braces: profile 9 is 8-bit AVC and SDR, so every HDR-shaped test passes it through and only the DV detector stands
        // between it and a destroyed RPU. A refused file is not a lost feature: it takes the awk_cc strip route and video_clean removes the captions on its
        // next re-encode, the right answer for HDR anyway.
        let ccRefusalMemo = null;
        const ccStripRefusal = () => {
            if (ccRefusalMemo !== null) return ccRefusalMemo;
            const mi = mediaInfoFor(ccVideo) || {};
            if (codecNameOf(ccVideo) !== 'h264') ccRefusalMemo = 'it is not H.264';
            else if (isDolbyVisionVideo(ccVideo, mi) || isHdrVideo(ccVideo, mi) || String(mi.HDR_Format_Compatibility || '').trim())
                ccRefusalMemo = 'it is HDR or Dolby Vision, whose metadata rides in the SEI the removal drops';
            else ccRefusalMemo = ccGopRefusal();
            return ccRefusalMemo;
        };
        // Whether a strip - made in this pass, or recorded for video_clean - may follow now: both caption fields must be out. A pass that ran a caption read
        // decides by what that read finished (set by the API routes' read), and a field it did not read stands on that field's read on record, which must
        // still describe this video (ccReadStaleWhy); otherwise field 2's read must be on record, or the container records no reads at all. A strip that is
        // not ready is not recorded either: a recorded request would be served with a field unread.
        let ccReadRan = null; let ccRead1Done = false; let ccRead2Done = false;
        const ccOutBy = (f, done, onRecord) => done || (!ccReadRan.includes(f) && onRecord && !ccReadStaleWhy());
        const ccStripReady = () => (ccReadRan ? ccOutBy(2, ccRead2Done, ccHas(CC_TOKENS.decoded2)) && ccOutBy(1, ccRead1Done, true)
            : (!canRecord || ccHas(CC_TOKENS.decoded2)));

        // The memo note the caption branches repeat verbatim, at three sites. Written once because it is a CONTRACT with the user, not incidental wording: it
        // tells them which containers keep the answer, and a wording drift between the sites reads as two different situations. Declared ahead of ccPlan,
        // which is an IIFE and would otherwise reach it in its temporal dead zone.
        const ccMemoTail = () => (canRecord ? ''
            : `; ${dstContainer} cannot store the awk_cc memo, so a later pass reads it again - remux to mkv or mp4 to stop that`);
        // The stop for a pending removal whose second field cannot get safely out on this pass - its reason on the line above: the read it is owed cannot
        // run, or its sidecar was placed where no later pass imports it. Going on would let video_clean remove the captions before field 2's text is out.
        const ccOwedReadStop = () => failFile('[embedded_cc=enabled] A caption removal is waiting for video_clean, but the second caption field is not safely'
            + ' out of the video and cannot be on this pass (see the line above) - stopping so it is not removed first; requeue once that is resolved, or set'
            + ' embedded_cc=disabled to let video_clean remove the captions as they are');
        // Removing the captions from the video once their text is out, the same on extract and import, each behind its own gate: in this -c copy pass where
        // the source may take it (ccStripRefusal), otherwise as a request recorded for video_clean's next re-encode - said, because until then a player shows
        // the captions AND the subtitle. Returns the token to record, or null. `removed` is the one outcome we are CERTAIN about: it ends this plugin's
        // round trip for these captions, and tells video_clean the video bitstream changed in this job, so its guard_shrink_savings never restores the
        // captioned original over it. Declining that memo costs only a repeated read, never data, so a marker-hostile container needs no warning there; a
        // request it cannot store does. Only extract meets one: an import stops a marker-hostile target before it muxes anything. The file-API route meets the
        // write-back checks only at its commit (commitWithExpected), so where that commit skips (apiWriteSkips) neither the strip nor the request is said,
        // while ccStripAt and the token still carry a pass with nothing else to write on to that commit, whose refusal then ends it.
        const ccStripOrDefer = (removed) => {
            const why = ccStripRefusal();
            const vTag = streamTag(ccVideo.index);
            if (!why) {
                ccStripAt = { index: ccVideo.index, removed };
                if (!apiWriteSkips) {
                    response.infoLog += `☐${vTag}[remove_source=true] Removing the closed captions from the video bitstream${
                        canRecord ? ' and recording it, so sub_worker does not read them out again' : ''}\n`
                        + (ccSeiLost.length ? `☒${vTag}[remove_source=true] The removal takes every SEI message of the video with it - its ${
                            ccSeiLost.join(' and ')} signal goes too\n` : '');
                }
                return canRecord ? CC_TOKENS.removed : null;
            }
            if (!canRecord) {
                response.infoLog += `☒${vTag}[remove_source=true] The captions cannot be removed from this video without re-encoding it, and ${dstContainer}`
                    + ' cannot store the awk_cc request for video_clean to find - they stay in the video and a player shows both copies; remux to mkv or mp4 to'
                    + ' hand the removal on\n';
                return null;
            }
            if (!apiWriteSkips) {
                response.infoLog += `☒${vTag}[remove_source=true] The captions cannot be removed from this video without re-encoding it (${why}) - recorded`
                    + ' the request, and video_clean will carry it out on its next encode; until then a player shows both copies\n';
            }
            return CC_TOKENS.strip;
        };
        // Hidden on import, visible on extract. On import the sidecar is staging - the next pass muxes it in and remove_source deletes it - so a media server
        // must not offer it in the gap between the two; on extract it IS the deliverable and belongs in plain sight beside the video. Named once, out here,
        // because the import mux needs the same name later to recognise the staging file going in, long after the plan has stopped having anything to say.
        // Each action reads the other's spelling as the same captions' sidecar. On import the visible one: an extract that kept the bitstream copy
        // (remove_source=false) leaves exactly that, and each import-side caption decision - the memo, the scope exemption, the untrusted gate, the strip
        // request - must hold whichever copy goes in. On extract the hidden one, as the memo: an import keeps it while the captions stay in the video, and an
        // extract that looked past it would decode them out of the video again.
        // ccBareAny is spelled whatever embedded_cc says, for ccCaptionNames below; the plan's own names are '' unless embedded_cc=enabled.
        const ccBareAny = ccVideo ? sidecarBasename(ccPseudoStream(ccVideo.index), false) : '';
        const ccNameBare = ccMode === 'enabled' ? ccBareAny : '';
        const ccName = ccNameBare && `${action === 'import' ? '.' : ''}${ccNameBare}`;
        // Field 2's sidecar is field 1's name with CC3 inserted after its s<N> anchor, which field 1's name always starts with (the pseudo stream has no title
        // and no role run): <video>.s<N>.CC3.und.sdh.srt, which the import parses back to title CC3, und, hearing impaired. Never spelled through
        // sidecarBasename's title cut, which a long video name cuts to nothing - the two names were then one, and ffmpeg wrote field 2 over field 1 (measured
        // at a 239-byte video name, exit 0). It is 4 bytes longer, so its byte cap covers both.
        const cc2Of = (bare) => {
            const anchor = `${videoBase}.s${ccVideo.index}`;
            return `${anchor}.CC3${bare.slice(anchor.length)}`;
        };
        const ccName2Bare = ccNameBare && cc2Of(ccNameBare);
        const ccName2 = ccName2Bare && `${action === 'import' ? '.' : ''}${ccName2Bare}`;
        const ccNameOf = (field) => (field === 2 ? ccName2 : ccName);
        // A field's two spellings, this action's own first.
        const ccSpellingsOf = (field) => {
            const bare = field === 2 ? ccName2Bare : ccNameBare;
            return [ccNameOf(field), action === 'import' ? bare : `.${bare}`];
        };
        // The caption sidecars' names under both spellings belong to the captions whatever embedded_cc says: no subtitle stream's extract takes one as its
        // sidecar by its text (claimedBy), so a subtitle holding the captions' text gets its own. Taken by one, under remove_source=true that subtitle would
        // leave the video with its text only in the import's hidden record, which media servers skip, or in the captions' own file, which their round trip
        // moves on. Under remove_source=false the subtitle stays in the video, so it may take a VISIBLE one: a stack alternating import and extract then
        // finds the visible copy the extract places of the import's record, rather than extracting the imported caption tracks again each time.
        const ccVisibleNames = ccBareAny ? [ccBareAny, cc2Of(ccBareAny)] : [];
        const ccCaptionNames = ccVisibleNames.flatMap((n) => [n, `.${n}`]);
        const ccDestOf = (field) => (placeViaApi() ? serverDestFor(ccNameOf(field)) : '');
        // On extract the import's hidden record answers whether the captions were read, but the extract's deliverable is the visible sidecar beside the
        // video, so a copy of the record is placed there - never a decode - and a strip waits for it (ccPlan). '' once the copy is in place, else why not.
        // Where this node writes the library, a plain copy that never replaces a file; otherwise uploaded as extract uploads its own sidecars, from the
        // library this node reads or, with no library view, from a copy fetched into private staging.
        const ccCopyVisible = (from, field) => {
            if (!placeViaApi()) {
                try { fs.copyFileSync(libPathOf(from), libPathOf(ccNameOf(field)), fs.constants.COPYFILE_EXCL); return ''; }
                catch (e) { return logPath(e && e.message ? e.message : e); }
            }
            let dir = ''; let src = libPathOf(from); let why = '';
            if (readViaApi()) {
                try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_ccmemo_')); }
                catch (e) { return `no staging directory (${e && e.message ? e.message : e})`; }
                src = path.join(dir, 'memo.srt');
                const got = downloadLibraryFile(serverDestFor(from), src, SIDECAR_HASH_MAX);
                if (!got.ok) why = `it could not be fetched - ${got.why}`;
            }
            if (!why) {
                const up = uploadLibraryFile(ccDestOf(field), src, SIDECAR_SPAWN_TIMEOUT_MS / 1000);
                if (!up.ok) why = up.why;
            }
            if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ } }
            return why;
        };
        const isCcSidecar = (rel) => !!ccName && (rel === ccName || rel === ccName2 || (action === 'import' && (rel === ccNameBare || rel === ccName2Bare)));
        // The memo a finished read of these fields stamps: decoded and the fingerprint of the video read for field 1, decoded2 for field 2.
        const ccReadTokens = (fields) => fields.flatMap((f) => (f === 1 ? [CC_TOKENS.decoded, ccFpToken()] : [CC_TOKENS.decoded2]));
        // The mapped routes' read outputs, one per field, in the order of their lavfi inputs (ccPresetInputs).
        const ccPresetOutputs = (fields) => fields.map((f, i) => `-map ${1 + i}:s:0 -c:s text -f srt "${libPathOf(ccNameOf(f))}"`).join(' ');
        // A caption sidecar moved aside is kept beside it as a hidden, content-named copy - .<name>.<first 8 hex of the sha1 of its text>.prev - so each
        // distinct text (a hand edit, a swapped-out video's captions) keeps its own file and none is ever written over. The import scan never parses a .prev
        // (no subtitle extension) and media servers skip dotfiles. A name the 15 extra bytes take over NAME_BYTE_CAP is .awk_cc.<8 hex>.prev instead, which
        // still never writes over a different text: it is keyed on the text alone.
        const sha8 = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 8);
        const prevNameOf = (name, h) => {
            const long = `.${name.replace(/^\./, '')}.${h}.prev`;
            return Buffer.byteLength(long, 'utf8') <= NAME_BYTE_CAP ? long : `.awk_cc.${h}.prev`;
        };
        // Why a caption sidecar holding text is not taken as this video's read: none of its finished reads is on record.
        const ccUnbacked = 'no finished read of this video stands behind them (an interrupted pass, a container that could not record it, or a tool that'
            + ' dropped the tags)';
        // A caption sidecar no finished read stands behind, beside a video that still carries captions, on a container that records the read, where this node
        // places through the file API - read through a read-only mount, whose judge cannot move it aside, or held by the server: this pass reads the captions
        // again and places them over it, the upload replacing the file, so the read is recorded and the removal handed on. Its earlier text is kept beside it
        // first as the judge's move aside keeps it, at prevNameOf's name, unless the read holds the same text (ccKeepEarlier), which is what a sidecar an
        // earlier pass read on a container that records no read holds after its remux. An empty one the mount cannot remove is read over too (`empty`, no
        // earlier text to keep), and a read finding that field empty is its verdict. ccReplacing holds each such field's { name, bytes, text, prev, empty,
        // note }
        // for the read. The extract's ask for the import's hidden record is answered as absent instead: the read writes the visible name, and the record stays.
        const ccReplacing = new Map();
        const ccReplaceAt = (name, field, bytes) => {
            if (action === 'extract' && name !== ccNameOf(field)) return null;
            const empty = !bytes.length;
            const held = empty ? 'is empty, but no read of both caption fields stands behind it' : `holds captions, but ${ccUnbacked}`;
            ccReplacing.set(field, { name, bytes, text: ffmpegText(bytes, 'srt').text, prev: '', empty,
                note: `☒[embedded_cc=enabled] ${name} ${held} - reading the captions again to replace it\n` });
            return { replaced: true };
        };
        // The same for a sidecar the server holds, whose text is fetched for it first: one that cannot be fetched is left alone, and the captions with it.
        const ccReplaceRemote = (at, field) => {
            let dir = ''; let bytes = null; let why = '';
            try {
                dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awk_ccprev_'));
                const local = path.join(dir, 'earlier.srt');
                const got = downloadLibraryFile(serverDestFor(at), local, SIDECAR_HASH_MAX);
                if (got.ok) bytes = fs.readFileSync(local); else why = got.why;
            } catch (e) { why = logPath(e && e.message ? e.message : e); }
            if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* best effort - a temp dir left behind is harmless */ } }
            return bytes ? ccReplaceAt(at, field, bytes)
                : { plan: { job: null, note: `☒[embedded_cc=enabled] Could not read ${at} to check it (${why}) - leaving it alone\n` } };
        };
        // A caption sidecar ccPlan found in the library on a LOCAL view, judged as field 1's or field 2's: { plan } answers the plan outright, { leftoverNote }
        // means it was cleared away and the captions are read again, and { state, field, name, note } reports it 'text' (the captions are out), 'kept' (it is
        // their only copy) or 'empty' (judged, and unlinked unless `unlinked` says otherwise).
        const judgeLocalCaptionSidecar = (full, name, field) => {
            let text = null; let why = '';
            try { text = readTextCapped(full, SIDECAR_HASH_MAX); } catch (e) { text = null; why = e && (e.overCap || e.notRegular) ? e.message : ''; }
            if (text === null) {
                return { plan: { job: null, note: `☒[embedded_cc=enabled] Could not read ${name} to check it${why ? ` (${why})` : ''} - leaving it alone\n` } };
            }
            // Cue text proves the field carried captions, not that this file holds ALL of them. On the direct-write routes the srt is an extra output of
            // Tdarr's own ffmpeg run, written progressively, though only as the file protocol's 256 KiB write buffer fills (a small srt has nothing on disk
            // until then or the run's end: every read SIGKILLed on 8.1.2, 1.5 s to 60 s in, left both fields at 0 bytes), so a pass cancelled, killed or failed
            // past that leaves a well-formed PREFIX while its main output - which carries the read's own memo - is never accepted. So a finished read is
            // exactly the field's read token on the file, of a read video_clean has not withdrawn and whose video has not changed since; without one this is
            // that prefix, an outside tool's copy, or another video's captions, and stripping the bitstream or importing on it would lose captions. Where the
            // memos cannot persist (a marker-hostile container) nothing can tell them apart and a re-read would repeat forever, so the cue text stands there.
            const staleWhy = ccReadStaleWhy();
            const finished = (field === 1 ? ccHas(CC_TOKENS.decoded) || ccHas(CC_TOKENS.decoded2) : ccHas(CC_TOKENS.decoded2)) && !ccWithdrawn && !staleWhy;
            const cause = staleWhy ? `the video changed since they were read (${staleWhy})`
                : ccWithdrawn ? 'video_clean withdrew the caption read: it belongs to another video' : ccUnbacked;
            const cueless = hasNoCues(text, 'srt');
            if (!cueless && (finished || !canRecord)) {
                // A copy moved aside earlier with this very text is the re-read's twin: the text is in the library under this name, so the copy goes.
                const prev = prevNameOf(name, sha8(text));
                let note = '';
                try {
                    const prevFull = libPathOf(prev);
                    if (fs.lstatSync(prevFull).isFile() && readTextCapped(prevFull, SIDECAR_HASH_MAX) === text) {
                        fs.unlinkSync(prevFull);
                        note = `☑[embedded_cc=enabled] Removed ${prev}: an identical copy of ${name}\n`;
                    }
                } catch (e) { /* absent, unreadable or not removable: left as it is */ }
                return { state: 'text', field, name, note };
            }
            if (!cueless) {
                // No finished read stands behind this text. With no captions left in the video it is their only copy and stays; otherwise it is moved aside,
                // never deleted - a hand edit or another video's captions live nowhere else - and the captions are read again.
                const seen = ccProbeVerdict();
                if (seen === false) {
                    return { state: 'kept', field, name,
                        note: `☑[embedded_cc=enabled] Keeping ${name}: it holds closed captions the video no longer carries, so it is their only copy\n` };
                }
                if (seen !== true) {
                    return { plan: { job: null, untrusted: true, note: `☒[embedded_cc=enabled] ${name} holds captions, but ${cause}, and this node could not`
                        + ' check the video for captions - leaving it, and the captions in the video\n' } };
                }
                // A pass that reads no captions (ccNoRead) leaves it where it is - moved aside, it would be gone from the library until a pass that can read
                // them runs - and keeps the read as this file's work, which the copy checks then skip. One with no read on record, where this node places
                // through the file API (a read-only mount), is read over instead (ccReplaceAt), as the server's own copy is (lookFor); one whose read went
                // stale or was withdrawn still meets the move aside.
                if (ccNoRead) return { plan: { job: { fields: [1, 2] }, note: '' } };
                if (placeViaApi() && !staleWhy && !ccWithdrawn) {
                    let bytes = null;
                    try { bytes = fs.readFileSync(full); } catch (e) { bytes = null; }
                    if (bytes) return ccReplaceAt(name, field, bytes);
                }
                const prev = prevNameOf(name, sha8(text));
                try { fs.renameSync(full, libPathOf(prev)); } catch (e) {
                    return { plan: { job: null, untrusted: true, note: `☒[embedded_cc=enabled] ${name} holds captions, but ${cause}, and could not be moved`
                        + ` aside (${logPath(e && e.message ? e.message : e)}) - leaving it, and the captions in the video\n` } };
                }
                return { leftoverNote: `☒[embedded_cc=enabled] Moved ${name} aside to ${prev}: ${cause} - reading the captions again\n` };
            }
            // An empty sidecar is a verdict on its field only behind that field's finished read: with none it is what an interrupted read leaves (ffmpeg
            // creates the srt when it opens its outputs, and every read SIGKILLed on 8.1.2, 1.5 s to 60 s in, left both fields at 0 bytes), so the captions are
            // read again. Where no read can be on record (a marker-hostile container) the pass stands in for it. Beside the other field's sidecar of the same
            // spelling holding cue text it is the verdict of the read that wrote both, as a killed two-field read leaves text in neither below the write buffer
            // (a single-field read killed beside the other field's earlier text, or a kill past that buffer, is taken as one too). With no text beside it, the
            // pass that reads the library file - a classic job's first, and in a Flow every step before any step writes, so each Flow job judges the previous
            // job's read there - takes it for an earlier job's interrupted read and reads the captions again; a later pass takes it as this job's own read,
            // which the pass after a read judges and removes, and a leftover first met there (another plugin wrote the file first) is taken for one too. One
            // that cannot be removed (a read-only mount) is never read over by ffmpeg, which would have to write over a file it cannot replace, and a later
            // pass is no read behind it: no mapped read writes into a read-only library, and another plugin's write puts a later pass ahead of this job's first
            // read. On a marker-hostile container it is the verdict only beside the other field's text (standsIn); otherwise, before field 2 has been read, a
            // node placing through the file API reads it over by upload (ccReplaceAt), as it does one holding text - in-plugin, so a channel that is really
            // empty costs a decode on each pass that meets it, never a loop - and any other declines it - nothing recorded, kept out of the import - and the
            // captions stay in the video.
            const besideText = () => {
                const twin = ccSpellingsOf(field === 1 ? 2 : 1)[ccSpellingsOf(field).indexOf(name)];
                try { return !hasNoCues(readTextCapped(libPathOf(twin), SIDECAR_HASH_MAX), 'srt'); } catch (e) { return false; }
            };
            let unlinked = true;
            try { fs.unlinkSync(full); } catch (e) { unlinked = false; }
            // Where no read can be on record, what stands in for one: the other field's text beside it, or a later pass of the job for one this pass removed.
            const standsIn = () => (unlinked && !isOriginalPath(String(file._id || file.file))) || besideText();
            if (!unlinked && !(finished && ccHas(CC_TOKENS.decoded2)) && (canRecord || !standsIn())) {
                if (placeViaApi() && !staleWhy && !ccWithdrawn && !ccNoRead) return ccReplaceAt(name, field, Buffer.alloc(0));
                return { plan: { job: null, untrusted: true, note: `☒[embedded_cc=enabled] ${name} is empty, but no read of both caption fields stands behind`
                    + ' it, and it could not be removed - leaving it, and the captions in the video\n' } };
            }
            if (finished || (!canRecord && standsIn())) return { state: 'empty', field, name, unlinked };
            return { leftoverNote: `☒[embedded_cc=enabled] Removed an empty ${name} that no finished read stands behind (an interrupted pass?)`
                + `${ccNoRead ? '' : ' - reading the captions again'}\n` };
        };
        const ccPlan = (() => {
            if (ccMode !== 'enabled') return { job: null, note: '' };
            if (!ccVideo) return { job: null, note: '☑[embedded_cc=enabled] No video stream to read captions from\n' };
            if (ccHas(CC_TOKENS.none))
                return { job: null, note: '☑[embedded_cc=enabled] The caption channel was read on an earlier pass and carries no caption text\n' };
            // Nothing is left in the bitstream, so this ends the round trip outright - and it also spares the A53 re-probe the sidecar-exists branch below
            // would otherwise pay on every later pass while remove_source is on, which is the whole point of writing the memo on the pass that strips.
            if (ccHas(CC_TOKENS.removed))
                return { job: null, note: '☑[embedded_cc=enabled] The captions were extracted and the bitstream copy removed on an earlier pass\n' };
            // Whether the caption sidecars can be written at all - pure and cheap, so settled ahead of every read decision; '' when they can. The longer CC3
            // name is the one the filesystem cap bites on: both direct-write routes put the names into one ffmpeg command whose failure (exit 193 on macOS)
            // would quarantine the file. The caption SOURCE path needs its own test on the preset route, and the joined paths cannot stand in for it: videoBase
            // strips a quote out of the NAME, so one living in the video's own filename is invisible there while surviving verbatim in file.file - which the
            // two mapped branches interpolate into their quoted "movie=..." token. escapeMoviePath answers the filtergraph's parsers, not Tdarr's tokeniser, so
            // a " there closes the token and turns the rest into fresh argv entries, and an <io> truncates the whole command. The API route hands the same
            // string to spawnSync as one argv element, so it is exempt.
            const nameWhy = (() => {
                const nameBytes = Buffer.byteLength(ccName2, 'utf8');
                if (nameBytes > NAME_BYTE_CAP) {
                    return `☒[embedded_cc=enabled] Caption sidecar name would be ${nameBytes} bytes, over the ${NAME_BYTE_CAP}-byte filesystem limit - rename `
                        + 'the video shorter and requeue, keeping the captions in the video\n';
                }
                const unsafe = [1, 2].find((f) => !pathIsPresetSafe(libPathOf(ccNameOf(f))));
                if (unsafe) return `☒[embedded_cc=enabled] Library directory has a quote, control char or <io> - cannot write ${ccNameOf(unsafe)} safely\n`;
                if (!placeViaApi() && !pathIsPresetSafe(String(file.file || '')))
                    return '☒[embedded_cc=enabled] The video path has a quote, control char or <io> - cannot read the captions safely\n';
                const lost = [1, 2].find((f) => placeViaApi() && !ccDestOf(f));
                if (lost) return `☒[embedded_cc=enabled] No path translator maps this library directory back to the server - cannot write ${ccNameOf(lost)}\n`;
                return '';
            })();
            // An existing caption sidecar is the memo that the decode already happened. Wherever the library can be READ - a mapped node, or any resolved
            // mount, read-only included - it can also be opened, which is the only way to tell a field that carried no text from one that was never read: A53
            // side data is present whether or not anyone was speaking, so an empty field looks exactly like a full one to the probe. On the API route an
            // unconfirmed answer stops here: a job would upload over whatever is there, and the captions stay put for a later pass; a sidecar the server holds
            // is trusted as it is, unless the read behind it was withdrawn or no longer matches a video that may still carry captions, or none stands behind it
            // where the container records the read and the video still carries captions, when it is read over (ccReplaceRemote). Returns null when that
            // spelling is absent, { remote } for a trusted one on the server, or what judgeLocalCaptionSidecar answers. A name this pass never writes
            // (`optional`: extract's ask for the import's hidden record) is absent when the answer is unconfirmed or a link stands there - nothing is written
            // over it, so neither may stop the read.
            const lookFor = (at, field, optional) => {
                const atFull = libPathOf(at);
                const remote = readViaApi() ? sidecarExistsRemote(placeViaApi() ? serverDestFor(at) : '') : null;
                if (optional && (remote ? remote.state === 'unknown' : isSymlinkAt(atFull))) return null;
                if (remote && remote.state === 'unknown') {
                    return { plan: { job: null, note: `☒[embedded_cc=enabled] Could not confirm whether ${at} is already in the library (${remote.why}) - `
                        + 'not overwriting it; the captions stay in the video for a later pass\n' } };
                }
                // A symbolic link at the name (isSymlinkAt) is neither read as the memo nor written through, and is kept out of the import below like any
                // untrusted sidecar. Only a local view can see one; the API route asks the server, which cannot say.
                if (!remote && isSymlinkAt(atFull)) {
                    return { plan: { job: null, untrusted: true, note: `☒[embedded_cc=enabled] ${at} in the library is a symbolic link - not reading or writing`
                        + ' through it, since it could point anywhere; remove it and requeue, the captions stay in the video\n' } };
                }
                const existing = remote ? (remote.state === 'present' ? 'remote' : '')
                    : ((() => { try { return fs.existsSync(atFull) ? 'local' : ''; } catch (e) { return ''; } })());
                if (existing === 'remote') {
                    const stale = ccWithdrawn ? 'video_clean withdrew the caption read' : ccReadStaleWhy();
                    // With no captions left in the video it is their only copy, as the local judge keeps one. A pass that reads no captions (ccNoRead) keeps
                    // the read as this file's work, as the local judge does.
                    if (!stale || ccProbeVerdict() === false) {
                        const read = field === 1 ? ccHas(CC_TOKENS.decoded) || ccHas(CC_TOKENS.decoded2) : ccHas(CC_TOKENS.decoded2);
                        if (!canRecord || read || ccProbeVerdict() !== true) return { remote: at };
                        if (ccNoRead) return { plan: { job: { fields: [1, 2] }, note: '' } };
                        return optional ? null : ccReplaceRemote(at, field);
                    }
                    return { plan: { job: null, untrusted: true, note: `☒[embedded_cc=enabled] ${at} in the library was read from another video (${stale}) -`
                        + ' not importing it or removing any captions; delete it and requeue to read this video\'s captions\n' } };
                }
                if (existing !== 'local') return null;
                return judgeLocalCaptionSidecar(atFull, at, field);
            };
            // Field 2 is read before anything else whenever field 1's read - or a removal, which stands for one - is on record and field 2's is not: files an
            // earlier version read on one field (a pending removal from 3.46.0, which writes no read memo; `decoded` from an earlier rc), and an API pass whose
            // field-2 placement failed. Ahead of the imported and strip-wait returns below, because those are exactly the files it exists for. With no
            // captions left in the video field 2 went with them, and the flow goes on. A read that cannot run while a removal waits for video_clean stops the
            // file: video_clean, later in this same cycle, would otherwise remove field 2 unread. Not where field 1's read no longer describes this video
            // (ccReadStaleWhy) and no caption track is imported: the field loop below then moves field 1 aside and reads both fields in one pass, and a
            // pending removal waits at the strip-wait for video_clean, whose own stale check withdraws it. Beside `imported` the field-2 read still runs,
            // since video_clean serves a removal there with no read.
            if (!ccHas(CC_TOKENS.decoded2) && (ccHas(CC_TOKENS.strip) || ccHas(CC_TOKENS.decoded)) && ccProbeVerdict() !== false
                && (ccHas(CC_TOKENS.imported) || !ccReadStaleWhy())) {
                const found = nameWhy ? null : lookFor(ccName2, 2);
                const decline = nameWhy || (!found || found.leftoverNote || found.replaced ? '' : found.plan ? found.plan.note
                    : `☒[embedded_cc=enabled] ${ccName2} is already in the library with no finished read of the second field behind it - not writing`
                        + ` over it; delete ${ccName2} and requeue to read the second field, or set embedded_cc=disabled\n`);
                if (decline) {
                    if (ccHas(CC_TOKENS.strip)) {
                        response.infoLog += decline;
                        ccOwedReadStop();
                    }
                    return { job: null, untrusted: !!(found && found.plan && found.plan.untrusted),
                        note: `${decline}☒[embedded_cc=enabled] The second caption field cannot be read on this pass (see the line above) - keeping the`
                            + ' captions in the video\n' };
                }
                return { job: { fields: [2] }, note: `${found?.leftoverNote || ''}${ccNoRead ? '' : `☐${streamTag(ccVideo.index)}[embedded_cc=enabled] The`
                    + ` second caption field has not been read on this file - reading it to ${ccName2} before the captions can be removed from the video\n`}` };
            }
            // An EMPTY field-2 sidecar is cleared once field 2's read is on record, ahead of the returns below: the field-2 read above can leave one behind
            // them, and a media server would offer it, or the import mux it in, as an empty subtitle.
            let cleared2 = false;
            const clearNote = (() => {
                if (readViaApi() || !ccHas(CC_TOKENS.decoded2)) return '';
                let line = '';
                for (const at of new Set([ccName2, ccName2Bare])) {
                    try {
                        const st = fs.lstatSync(libPathOf(at));
                        if (!st.isFile() || st.size !== 0) continue;
                        fs.unlinkSync(libPathOf(at));
                        cleared2 = true;
                        line += `☑[embedded_cc=enabled] The second caption field carries no caption text - removed the empty ${at}\n`;
                    } catch (e) { /* absent, or not removable: judged with the rest below */ }
                }
                return line;
            })();
            if (ccHas(CC_TOKENS.imported))
                return { job: null, note: `${clearNote}☑[embedded_cc=enabled] Closed captions are already embedded as a subtitle track\n` };
            // A recorded `strip` is always video_clean's to serve, never this plugin's: a request recorded on a source this pass could not filter that now
            // looks filterable means the video changed under it, and re-deriving it here re-emits a byte-identical tag-only mux every pass, which Tdarr
            // refuses as an infinite transcode loop and ERRORS an undamaged file.
            if (ccHas(CC_TOKENS.strip))
                return { job: null, note: `${clearNote}☑[embedded_cc=enabled] Caption removal already recorded - waiting for video_clean to re-encode\n` };
            if (nameWhy) return { job: null, note: `${clearNote}${nameWhy}` };
            // Each field's sidecar, field 1 first, under either spelling, judged the same way (see ccName). On extract the import's hidden record is asked for
            // only where the visible name is absent and a read would otherwise run (the video carries captions), and only while the read on record is this
            // video's whatever remove_source says - copied from another video it would deliver that video's captions. Found, it gets its visible copy
            // (ccCopyVisible); one that cannot be placed keeps the captions in the video (copyMissing) and is not reported as extracted (uncopied).
            let notes = clearNote; let copyMissing = false;
            const remotes = []; const judged = [];
            for (const field of [1, 2]) {
                for (const at of ccSpellingsOf(field)) {
                    const record = action === 'extract' && at !== ccNameOf(field);
                    if (record && !(file.hasClosedCaptions === true || ccProbeVerdict() === true)) continue;
                    const recordStale = record && (ccWithdrawn ? 'video_clean withdrew the caption read' : ccFpStaleWhy(ccTokens,
                        ccTokensOf(otherArguments?.originalLibraryFile?.ffProbeData?.format?.tags), ccVideo, ccDigest));
                    if (recordStale) {
                        notes += `☑[embedded_cc=enabled] Leaving ${at} alone: it was read from another video (${recordStale}), so this video's captions`
                            + ' are read instead\n';
                        continue;
                    }
                    const found = lookFor(at, field, record);
                    if (!found) continue;
                    if (found.plan) return { ...found.plan, note: `${notes}${found.plan.note}` };
                    if (found.leftoverNote) { notes += found.leftoverNote; continue; }
                    if (found.replaced) break;
                    notes += found.note || '';
                    let name = at; let uncopied = false;
                    if (record && (found.remote || found.state !== 'empty')) {
                        const why = ccCopyVisible(at, field);
                        if (!why) name = ccNameOf(field);
                        uncopied = !!why;
                        copyMissing = copyMissing || uncopied;
                        const what = found.state === 'kept' ? 'the video no longer carries these captions, so this is their only copy, now where a media server'
                            + ' lists it' : 'the captions an import already read out of this video, so they are not read again';
                        notes += why ? `☒[embedded_cc=enabled] Could not place a copy of ${at} at ${ccNameOf(field)} (${why})${removeSource
                            ? ' - the captions stay in the video until it is there' : ''}\n` : `☑[embedded_cc=enabled] Copied ${at} to ${name}: ${what}\n`;
                    }
                    if (found.remote) remotes.push({ name, field, uncopied });
                    else judged.push({ ...found, name, uncopied });
                    break;
                }
            }
            const rereadNote = (field, beside) => `☐${streamTag(ccVideo.index)}[embedded_cc=enabled] Caption field ${field} has no sidecar beside`
                + ` ${beside.join(', ')} - reading it to ${ccNameOf(field)} before the captions can be removed\n`;
            // The import's twin of the extract's re-read below: a field-1 staging file gone since its read, the read still on record, would let the import
            // mux CC3 alone and strip, with field 1's captions then nowhere. owe1 (its line, '' when none) asks for field 1 to be read again, and the import
            // takes it only where a caption sidecar goes into its mux (see there): one whose text is already a track, with nothing else to mux, is kept as
            // the memo and records nothing, so a read for it would repeat every pass when field 1 is legitimately empty, which leaves no sidecar to find.
            // Under remove_source=true only, where the strip follows; a container that cannot record the import stops it before any mux. A field 2
            // judged empty, or absent too, is read again with field 1 below.
            const field2Text = [...remotes, ...judged.filter((s) => s.state !== 'empty')].filter((s) => s.field === 2);
            const owe1 = action === 'import' && canRecord && removeSource && field2Text.length && ![...remotes, ...judged].some((s) => s.field === 1)
                && (ccHas(CC_TOKENS.decoded) || ccHas(CC_TOKENS.decoded2)) ? rereadNote(1, field2Text.map((s) => s.name)) : '';
            // On extract a sidecar the library holds for field 1 - trusted, or copied there this pass - owes the strip under remove_source as the local judge's
            // does: the read behind it finished on this video, and ccStripReady and ccStripRefusal still decide.
            if (remotes.length) {
                const owedRemote = action === 'extract' && removeSource && !copyMissing && remotes.some((r) => r.field === 1) && ccProbeVerdict() === true;
                return { job: null, staged: true, stagedNames: remotes.map((r) => r.name), stripOwed: owedRemote, owe1,
                    note: `${notes}${remotes.filter((r) => !r.uncopied).map((r) => `☑[embedded_cc=enabled] Caption sidecar already in the library: ${r.name}\n`)
                        .join('')}` };
            }
            // Text in either field ends the read: the captions are out. A sidecar that landed on an earlier pass and holds real cue text is what lets the
            // bitstream copy go NOW - this is the pass that owes the strip, not the one that wrote the sidecar: ffmpeg exits 0 having written a cue-less srt
            // whenever a field decodes empty, so a same-pass strip deletes captions nothing ever captured. Re-probed rather than trusting the library flag -
            // once the strip has landed the captions are gone, and owing a SECOND identical strip is what Tdarr refuses as an infinite transcode loop. Only
            // paid when remove_source is on and this is an extract pass: import strips through its own consumed-sidecar path and never reads stripOwed.
            const texts = judged.filter((s) => s.state !== 'empty');
            const emptyLine = (s) => `☑[embedded_cc=enabled] Caption field ${s.field} carries no caption text - ${s.unlinked ? `removed the empty ${s.name}`
                : `${s.name} could not be removed`}\n`;
            if (texts.length) {
                const owed = action === 'extract' && removeSource && !copyMissing && !texts.some((s) => s.state === 'kept') && ccProbeVerdict() === true;
                const out = texts.filter((s) => s.state === 'text' && !s.uncopied).map((s) => s.name);
                // A field with no sidecar judged this pass is read again before a strip that would go without it, as the owed field-2 read above: either
                // field where the container records no reads (an earlier version read field 1 alone), and field 1 behind its read on record (its sidecar
                // deleted or renamed since) - field 2's absence there is its empty verdict (clearNote). Not where the strip is refused, which no read can
                // change, so it would repeat every pass. On the API placement route the read finishes in this pass and the strip follows it there, an
                // empty field included (stripOwed), since an empty read leaves the next pass nothing to judge.
                const reread = owed && !ccStripRefusal() ? [1, 2].find((f) => !judged.some((s) => s.field === f)
                    && (f === 1 ? !canRecord || ccHas(CC_TOKENS.decoded) || ccHas(CC_TOKENS.decoded2) : !canRecord)) : 0;
                if (reread) return { job: { fields: [reread] }, stripOwed: placeViaApi(), note: `${notes}${ccNoRead ? '' : rereadNote(reread, out)}` };
                // A write the copy checks skip (copyStop, apiWriteSkips) removes nothing, so its line says no removal; stripOwed still takes it to that skip.
                const now = owed && !copyStop && !apiWriteSkips && ccStripReady() && !ccStripRefusal();
                return { job: null, stripOwed: owed, owe1, note: `${notes}${judged.filter((s) => s.state === 'empty').map(emptyLine).join('')}${out.length
                    ? `☑[embedded_cc=enabled] Captions already extracted to ${out.join(', ')}${now
                        ? ' - removing the bitstream copy now that the sidecar is confirmed to hold them' : ''}\n` : ''}` };
            }
            // Both fields read and empty is the verdict `none` records, so no later pass repeats the decode. So is an empty sidecar that cannot be removed
            // (the judge passes one only behind a read of both fields): a re-read would have to write over it. Recording the verdict takes a mux of its own,
            // and that is only safe where the tag comes back out: on a marker-hostile container the identical tag-only pass would be recomputed and re-emitted
            // every time - which Tdarr refuses as an infinite transcode loop and ERRORS the file - so the memo is declined there and the decode paid again. A
            // write the copy checks skip (copyStop, apiWriteSkips) records nothing, so its line claims no memo; the record still takes the pass to that skip.
            const empty1 = judged.some((s) => s.field === 1);
            if (judged.some((s) => !s.unlinked) || (empty1 && (cleared2 || judged.some((s) => s.field === 2)))) {
                const gone = judged.filter((s) => s.unlinked).map((s) => s.name);
                const stuck = judged.filter((s) => !s.unlinked).map((s) => s.name);
                const what = [gone.length ? `removed the empty ${gone.join(', ')}` : '', stuck.length ? `${stuck.join(', ')} could not be removed` : '']
                    .filter(Boolean).join('; ');
                const recorded = canRecord && !copyStop && !apiWriteSkips;
                return { job: null, record: canRecord ? CC_TOKENS.none : '', note: `${notes}☒[embedded_cc=enabled] The caption channel carries no caption text`
                    + ` - ${what}${recorded ? ' and recorded it so no later pass re-reads it' : ccMemoTail()}\n` };
            }
            // An empty field with no verdict beside it (the other field's sidecar is gone) is read again with the other.
            notes += judged.map((s) => `☒[embedded_cc=enabled] Removed the empty ${s.name}, but the other caption field's sidecar is missing${ccNoRead
                ? '' : ' - reading the captions again'}\n`).join('');
            // Nothing memoised, so pay for the cheap check. Only `true` from the library scan is information - it reports false both for a file with no
            // captions and for one its scanner could not parse - so a false still goes to the probe, and an 'unknown' probe leaves the file alone.
            if (file.hasClosedCaptions !== true) {
                const seen = ccProbeVerdict();
                if (seen === 'unknown') {
                    return { job: null, note: `${notes}☒[embedded_cc=enabled] Could not check this file for closed captions on this node - leaving it`
                        + ' alone\n' };
                }
                if (seen === false) return { job: null, note: `${notes}☑[embedded_cc=enabled] No embedded closed captions in this file\n` };
            }
            return { job: { fields: [1, 2] }, note: notes };
        })();
        response.infoLog += ccPlan.note;
        // ccReadViaApi's beforeUpload for a field it reads over a sidecar (rep, from ccReplacing): its earlier text goes up as rep.prev first, from the read's
        // own staging directory, unless the read holds the same text or none, or the sidecar held none - '' then, or why it could not be kept.
        const ccKeepEarlier = (rep) => (tmp) => {
            let now = null;
            try { now = readTextCapped(tmp, SIDECAR_HASH_MAX); } catch (e) { now = null; }
            if (now === '' || now === rep.text || rep.empty) return '';
            const prev = prevNameOf(rep.name, sha8(rep.text));
            const local = path.join(path.dirname(tmp), 'earlier');
            try { fs.writeFileSync(local, rep.bytes); }
            catch (e) { return `its earlier text could not be staged to keep (${logPath(e && e.message ? e.message : e)})`; }
            const up = uploadLibraryFile(serverDestFor(prev), local, SIDECAR_SPAWN_TIMEOUT_MS / 1000);
            if (!up.ok) return `its earlier text could not be kept as ${prev} - ${up.why}`;
            rep.prev = prev;
            return '';
        };
        // The API routes' caption read: ONE placeSidecars call per field, field 1 first and field 2 only once field 1 finished (placed, or empty), both ahead
        // of the subtitle jobs' own call - so a partial result never means "field 2 read, field 1 not", and a slow caption decode cannot fail the subtitle
        // extraction (each call has its own spawn and budget; the decodes are additive, so this costs what one run reading both would). Returns { placed,
        // empty, failed: { name, why } | null, read }, read holding decoded for a finished field 1 and decoded2 for a finished field 2. A field read over a
        // sidecar (ccReplacing) is placed at that sidecar's name, its earlier text kept first (ccKeepEarlier); one that reads empty there fails, as the
        // upload writes nothing and the text left at the name is not this video's read - over an empty sidecar it is that field's empty read.
        const ccReadViaApi = (fields) => {
            const res = { placed: [], empty: [], failed: null, read: [] };
            for (const f of fields) {
                const rep = ccReplacing.get(f);
                const name = rep ? rep.name : ccNameOf(f);
                const got = placeSidecars([{ name, dest: rep ? serverDestFor(name) : ccDestOf(f), args: ccLavfiArgs(f - 1, ccVideo.index),
                    beforeUpload: rep && ccKeepEarlier(rep) }]);
                if (got.placed.has(name)) res.placed.push(name);
                else if (got.empty.has(name) && (!rep || rep.empty)) res.empty.push(name);
                else {
                    res.failed = { name, why: rep && got.empty.has(name) ? 'this video\'s read of that caption field holds no text, so the text it holds is'
                        + ' not this video\'s captions - delete it and requeue' : got.failed.get(name) || 'it was not placed' };
                    break;
                }
                res.read.push(f === 1 ? CC_TOKENS.decoded : CC_TOKENS.decoded2);
            }
            ccReadRan = fields;
            ccRead1Done = res.read.includes(CC_TOKENS.decoded);
            ccRead2Done = res.read.includes(CC_TOKENS.decoded2);
            return res;
        };
        // What an API read leaves on record (decoded2 alone for a field-2 read; field 1's read carries the video's fingerprint), and its lines: one per
        // placed field, one per empty field beside another outcome - both empty is the `none` verdict, reported by the caller - and the failure, with
        // `failTail` after it. A field read over a sidecar (ccReplacing) says so ahead of its outcome, and once placed what became of its earlier text, so a
        // field the read never reached says nothing.
        const ccApiTokens = (res) => [...res.read, ...(res.read.includes(CC_TOKENS.decoded) ? [ccFpToken()] : [])];
        const ccApiBothEmpty = (res) => res.empty.length === 2;
        const ccApiLines = (res, failTail) => {
            const repOf = (n) => [...ccReplacing.values()].find((r) => r.name === n);
            return [
                ...res.placed.map((n) => `${repOf(n)?.note || ''}${ccReadLine(ccVideo.index, n)}${!repOf(n) ? '' : `☑[embedded_cc=enabled] Replaced ${n}${
                    repOf(n).prev ? ` - its earlier text is kept beside it as ${repOf(n).prev}` : repOf(n).empty ? ', which held no text'
                        : ', which held the same text'}\n`}`),
                ...res.empty.map((n) => `${repOf(n)?.note || ''}${ccApiBothEmpty(res) ? '' : `☑${streamTag(ccVideo.index)}[embedded_cc=enabled] Caption field ${
                    n === ccName2 ? 2 : 1} carries no caption text - nothing written to ${n}\n`}`),
                ...(res.failed ? [`${repOf(res.failed.name)?.note || ''}☒${streamTag(ccVideo.index)}[embedded_cc=enabled] Could not place`
                    + ` ${res.failed.name} in the library - ${res.failed.why}${failTail}\n`] : []),
            ].join('');
        };

        // Union with whatever the tag already holds rather than replacing it: an earlier extract pass may have recorded a pending `strip` that video_clean has
        // not reached yet, and overwriting it would turn a deferred removal into one nothing will ever perform. The fingerprint is rebound by a new field-1
        // read and otherwise carried; a pass that serves the request (`removed`) retires it and its binding together.
        const ccTagArg = (...add) => {
            const prior = ccTokensOf(file.ffProbeData.format?.tags);
            const tokens = new Set(prior.filter((t) => !t.startsWith(CC_FP_PREFIX)));
            let fp = add.find((t) => t.startsWith(CC_FP_PREFIX)) || (ccFpOf(prior) ? `${CC_FP_PREFIX}${ccFpOf(prior)}` : '');
            for (const t of add) if (!t.startsWith(CC_FP_PREFIX)) tokens.add(t);
            if (add.includes(CC_TOKENS.removed)) { tokens.delete(CC_TOKENS.strip); fp = ''; }
            if (fp) tokens.add(fp);
            return globalMetaArg(CC_TAG, escMeta([...tokens].join(',')));
        };
        // Recording an empty caption channel takes a mux of its own: the tag IS the memo that stops the decode being repeated, and on a file with nothing
        // else queued there would be no other command to carry it. One pass, once per file, and every later pass reads the token and skips.
        if (ccPlan.record) return commitWithExpected(`-map 0 -c copy${ccTagArg(ccPlan.record)}`, streams);
        // ====== END EMBEDDED CLOSED CAPTIONS: PER-FILE PLAN ======

        if (action === 'extract') {
            // ====== EXTRACT: embedded text subs -> sidecars (+ optional removal) ======
            // Duplicate tracks the file already carries go before anything else: a dropped stream must not also be written to a sidecar, or the copy we just
            // decided was redundant comes straight back on the next import under a name of its own.
            // Its ☐ lines are printed once the pass is known to write (below), so a skipped pass promises no removal.
            const dupes = dedupeEmbeddedSubs(streams.filter((s) => codecTypeOf(s) === 'subtitle'));
            dupes.dropIdx.forEach((i) => droppedDuplicates.add(i));
            const eligible = streams.filter((s) => codecTypeOf(s) === 'subtitle' && isTextSub(s)
                && !dupes.dropIdx.includes(s.index)
                && !(langFilter && !langFilter.has(langMatchKey(resolveLang(s) || 'und'))));
            // A DEFERRED caption strip is work of its own: the sidecar landed on an earlier pass, so there is no job and nothing to extract, yet the
            // bitstream copy still has to come out. Bailing here would leave the captions in the video forever, with the sidecar beside it.
            if (!eligible.length && !dupes.dropIdx.length && !ccPlan.job && !ccPlan.stripOwed) {
                // Said apart from a file with none, so the user checks the setting rather than the media.
                if (langFilter && streams.some((s) => codecTypeOf(s) === 'subtitle' && isTextSub(s))) {
                    return skip(`☑[only_languages=${logSafe(inputs.only_languages)}] No text subtitle in these languages to extract\n`);
                }
                return skip('☑No text subtitles to extract\n');
            }
            if (copyStop) return skip(copyStop);
            if (!apiWriteSkips) response.infoLog += dupes.log;

            // method_unmapped=mount on a node where the mount is not actually there. Extract does not need it - the file API still lands every sidecar in the
            // library - so failing here would be gratuitous when the work can be done. But it must not pass in silence: the user asked for a mount, the mount
            // is not working, and the next IMPORT pass hard-fails on this very thing (there the directory is the only way to FIND sidecars, so there is
            // nothing to fall back to). Same wording as that failure, so the two read as one problem. A pass whose write skips (apiWriteSkips) says its route
            // only once it goes on to place a sidecar (below): it may place none, and it writes nothing.
            let mountNote = '';
            if (isUnmappedNode && unmappedMode === 'mount' && !mountedLib().dir) {
                mountNote = `☒[method_unmapped=mount] Could not reach the library from this node - ${mountedLib().why}\n`
                    + '☒[method_unmapped=mount] Placing sidecars through the file API instead; import will FAIL on this node until the mount works\n';
            } else if (isUnmappedNode && unmappedMode === 'mount' && !mountedLib().writable) {
                mountNote = `☒[method_unmapped=mount] The library at ${mountedLib().dir} (via ${mountedLib().via}) is read-only from this node - `
                    + 'reading through the mount, placing sidecars through the file API\n';
            } else if (isUnmappedNode && unmappedMode === 'mount') {
                mountNote = `☑[method_unmapped=mount] Writing to the library at ${mountedLib().dir} (via ${mountedLib().via})\n`;
            }
            if (!apiWriteSkips) response.infoLog += mountNote;

            // A styled subtitle is exported as a .mks BUNDLE carrying the subtitle plus every font attachment, because those fonts exist nowhere else
            // (see STYLED_BUNDLE.ext). Loose text sidecars stay the default for everything else: a plain srt, and an ass/ssa in a file with no fonts, have
            // nothing to carry and are far more useful as editable text on disk.
            const fontIndices = streams.filter((s) => codecTypeOf(s) === 'attachment' && isFontAttachment(s)).map((s) => s.index);
            const fontMaps = fontIndices.map((i) => ` -map 0:${i}`).join('');
            // deduplicate=enabled_checkmedia folds the removed duplicates' flags/title/language onto the keeper (dupes.retag), and retagArgs restamps the
            // SURVIVING stream with it - but a keeper remove_source extracts leaves keptSubs, so that restamp is dropped (retagArgs: outIdx < 0), and the
            // sidecar NAME is the sole authority on the reimported identity. So a name is spelled from the stream as the fold leaves it (foldedStream), or the
            // round trip loses the folded SDH flag / title / real-language-onto-und keeper; on an mp4-family output that includes the handler the fold writes
            // or keeps, or the next pass reads another handler-only role token and extracts the track again under a second name.
            const foldRetag = (st) => foldedStream(dupes.retag, st);
            // A stream as this pass's output holds it: a keeper as the fold restamps it, any other track as the name carry leaves it on an mp4-family output
            // (mp4NameCarryView); a changed one is marked sidecarView, so sidecarTitleOf reads its tags rather than the source's mediaInfo.
            const carryView = (st) => {
                const f = foldRetag(st);
                const v = f !== st ? f : mp4NameCarryView(dstContainer, [st])(st);
                return v === st ? st : { ...v, sidecarView: true };
            };
            // The stream a sidecar's name is spelled from (sidecarTitleOf): carryView's for a stream this pass keeps. A stream remove_source takes out of the
            // file keeps its FULL name, a keeper's folded title as it is: no box of the output holds it, so no box limit applies, and the sidecar is then its
            // only copy (measured: a non-ASCII title-box name was dropped from it without a word). carryView's spelling is an earlier name for it
            // (earlierSidecarNames).
            const sidecarView = (st) => {
                if (!removeSource) return carryView(st);
                const f = foldedStream(dupes.retag, st, true);
                return f === st ? st : { ...f, sidecarView: true };
            };

            // Which file already on disk is this track's sidecar, by one rule: (1) the current name, whenever an entry spelled exactly so exists
            // (entryAt) - a user's edit under it is theirs; (2) else the previous sub_worker's own titled or role-token spelling, by name
            // (earlierSidecarNames); (3) else a file under any other spelling, only when its cue texts are this stream's and no other stream shares them
            // - on a library this node can read, any of this video's sidecars in the stream's language (sidecarByText), and on the file API route, which
            // cannot list, the earlier spellings and this name at each of the file's other subtitle indices, each downloaded (cueTextRemote) - and under
            // remove_source=true only as it is when it spells the track as the current name does (sameSpelledTrack), else renamed to the current name,
            // or, where the node cannot rename, the stream kept and no new name written while that file stands (an empty or incomplete current name is
            // still written over); (4) a file at one of this track's earlier spellings that holds no text while the stream has cues (emptyCopyAt; on the
            // file API each downloaded, (2)'s too: ownSpellingRemote) is deleted, and where the node cannot delete it the current name is written and,
            // under remove_source=true, the stream kept; (5) never through a symbolic link, and a candidate fails the file only on the file API, where
            // an unconfirmed answer - or under remove_source=true a file holding a NUL - waits for a later cycle, or the pass fails; (6) under
            // remove_source=true, on a library this node can read, a file left at this track's index, language and format is named when its text is this
            // stream's and another's too, and when it is no stream's it keeps the stream as (3)'s unrenamed file does (strayAtIndex).
            // What the rule leaves: under remove_source=false a sidecar the user EDITED under a spelling no longer current matches no text, so one new
            // sidecar is written beside it, and a stale file holding a text two streams share is taken by neither; and (1) has no content check, so after a
            // renumbering a track whose new index is a neighbour's old one takes that file by name and its own text is written again. On the file API,
            // which cannot list, a file under a title the track no longer has is not found, nor is an edit: under remove_source=true the stream goes, and
            // the import folds that file with the current one (their flags joined, the first title by name).
            // Returns { name, remoteAnswer, remoteVerdict, emptyLeft, oldLeft, stray }: the name kept; on the API route the server's
            // answer for it, reused by the loop's existence test, and under remove_source=true the verdict on the copy that answer
            // fetched ({ name, verdict }, sidecarAtNameRemote); the empty earlier spellings this node cannot delete (4); the files
            // (3) finds that it cannot rename (and (6)'s edits, which keep the stream the same way); and what (6) finds. Its unlinks,
            // renames and lines happen here, in the rule's order. nameWritable: whether the current name can be written at all.
            const adoptExistingSidecar = (s, spelled, bundle, earlier, claimed, nameWritable) => {
                let name = spelled; let remoteAnswer = null; let remoteVerdict = null;
                const emptyLeft = []; const oldLeft = []; let stray = [];
                if (!readViaApi()) {
                    const current = entryAt(name);
                    // Under remove_source=true (4) looks beside the current name too, every pass, so an empty file this node cannot delete keeps the stream
                    // while it stands; and a read-only mount, which renames nothing, has (3) look there as well.
                    const lookBesideCurrent = removeSource && placeViaApi();
                    for (const c of !current || removeSource ? earlier : []) {
                        if (!emptyCopyAt(s, libPathOf(c.name), c.name, bundle, streams)) continue;
                        if (!placeViaApi()) {
                            try {
                                fs.unlinkSync(libPathOf(c.name));
                                // With the current name already there nothing is written in its place, so the line says only what went.
                                response.infoLog += `☐${streamTag(s.index)} ${current ? `Removing ${c.name}` : `Replacing ${c.name} with ${name}`}`
                                    + ' - an earlier run left it empty\n';
                                continue;
                            } catch (e) { /* it stays, reported below */ }
                        }
                        emptyLeft.push(c.name);
                    }
                    const own = current ? undefined : earlier.find((c) => c.own && !c.byText && !emptyLeft.includes(c.name)
                        && fs.existsSync(libPathOf(c.name)) && !isSymlinkAt(libPathOf(c.name)))?.name;
                    const found = own || (current && !lookBesideCurrent) ? null : sidecarByText(s, name, earlier.map((c) => c.name), bundle, streams, claimed);
                    // Under remove_source=true, where the route can delete, (2)'s file is replaced under the current name when an interrupted run left it
                    // incomplete.
                    if (own && removeSource && !placeViaApi() && leftIncomplete(existingSidecarVerdict(s, own, bundle, streams), own)) {
                        try {
                            fs.unlinkSync(libPathOf(own));
                            response.infoLog += `☐${streamTag(s.index)}[remove_source=true] Replacing ${own} with ${name}`
                                + ' - an earlier run left it incomplete\n';
                        } catch (e) { name = own; }   // the check below meets it again, and says it could not be deleted
                    } else if (own) name = own;
                    else if (found && current) { if (!sameSpelledTrack(found, name)) oldLeft.push(found); }
                    else if (found && (!removeSource || sameSpelledTrack(found, name))) name = found;
                    else if (found && nameWritable && !placeViaApi()) {
                        try {
                            fs.renameSync(libPathOf(found), libPathOf(name));
                            response.infoLog += `☐${streamTag(s.index)}[remove_source=true] Renaming ${found} to ${name} - its text is this track's\n`;
                        } catch (e) { oldLeft.push(found); }
                    } else if (found && nameWritable) oldLeft.push(found);
                    if (removeSource) stray = strayAtIndex(s, name, bundle, streams, claimed);
                } else if (serverDestFor(name)) {
                    const atName = sidecarAtNameRemote(s, name, bundle, streams, removeSource);
                    remoteAnswer = atName.answer;
                    if (atName.verdict) remoteVerdict = { name, verdict: atName.verdict };
                    const absent = remoteAnswer.state === 'absent' && !remoteAnswer.empty;
                    // (3)'s name at another subtitle index, where a renumbering (a reorder, a dropped stream) left the sidecar: tried only while the current
                    // name is absent, so it costs at most one download per subtitle, and taken by its cue texts alone. Under remove_source=false the stream
                    // stays and nothing here renames the moved file, so every later extract pass pays this again: the request at the current name, then a
                    // download per other index until the moved one matches. Accepted, since nothing is lost and the only memo would be a tag, which costs a
                    // remux of the whole file.
                    const head = `${bundle ? '.' : ''}${videoBase}.s${s.index}.`;
                    const moved = !absent ? [] : streams.filter((x) => codecTypeOf(x) === 'subtitle' && x.index !== s.index)
                        .map((x) => ({ name: `${bundle ? '.' : ''}${videoBase}.s${x.index}.${name.slice(head.length)}`, byText: true, moved: true }))
                        .filter((c) => !claimed.has(c.name) && !earlier.some((e) => e.name === c.name));
                    let adopted = false;
                    for (const c of absent || (removeSource && remoteAnswer.state !== 'unknown') ? earlier.concat(moved) : []) {
                        if (adopted && !removeSource) break;
                        const byText = !c.own || c.byText;
                        const got = byText ? cueTextRemote(s, c.name, bundle, streams) : '';
                        if (c.moved && got !== 'same') continue;
                        const answer = byText ? null : ownSpellingRemote(s, c.name, bundle, streams);
                        if (got === 'empty' || answer?.empty) { emptyLeft.push(c.name); continue; }
                        if (got === 'same' && removeSource && !sameSpelledTrack(c.name, name)) {
                            if (nameWritable) oldLeft.push(c.name); adopted = true; continue;
                        }
                        if (adopted || !absent) continue;
                        if (got === 'same') { name = c.name; remoteAnswer = { state: 'present', why: '' }; adopted = true; }
                        // One holding a NUL beside other text is not trusted by name where the stream would go: it waits, as for any unconfirmed answer.
                        else if (answer && answer.state !== 'absent' && answer.state !== 'over') {
                            name = c.name; adopted = true;
                            remoteAnswer = removeSource && answer.unreadable ? { state: 'unknown', unreadable: true } : answer;
                        }
                    }
                }
                return { name, remoteAnswer, remoteVerdict, emptyLeft, oldLeft, stray };
            };
            // sidecarOut carries the extra ffmpeg outputs that write the sidecars on a node with a WRITABLE library view (mapped, or a writable mount).
            // Without one the same extractions are collected in placeJobs instead, to be run and uploaded by placeSidecars once the loop has seen every
            // stream - which is why the placement decision is made HERE: Tdarr runs the preset only after the plugin returns, so a preset output that
            // fails against a read-only mount cannot be caught and rerouted, only quarantined.
            let sidecarOut = ''; const removedIndices = new Set(dupes.dropIdx); let wrote = 0; let skipped = 0; let refused = 0; let bundled = 0;
            let deferred = 0; let held = 0; let unread = 0; let titleTruncated = false; let blank = 0; let unsure = 0; let ahead = 0;
            // The ☐ lines the write itself makes true on the mapped route - each Extract, each removal and what a removal loses - held for the commit, which
            // prints them only once the write is certain (commitWithExpected's `said`): a write the container's copy refusal skips extracts nothing. The file
            // API route places its sidecars in the loop and knows a skipped write up front (apiWriteSkips), so its lines go straight to the log.
            let atWrite = '';
            const sayAtWrite = (line) => { if (placeViaApi()) response.infoLog += line; else atWrite += line; };
            // One file a stream holds back as its cut copy ('short') and another as another subtitle's copy ('other', at its own name) gets the 'short' line
            // alone, whose advice is the one to follow: the 'other' line waits at its place in the log until the loop has seen every stream.
            const shortRels = new Set(); const otherHolds = [];
            // A subtitle whose sidecar would land more than SUBTITLE_LEAD_MAX_S out of time once the file is remuxed, by the import or any later pass
            // (subtitleLead), is not extracted, whatever it is written as - srt, WebVTT, ASS or a bundle - and stays embedded, said, before anything is
            // renamed or replaced for it. That holds under remove_source=false too, though the track stays: whatever starts the file ahead of the picture is
            // what a refusal asks to be fixed, and the fix moves the file's start (measured on 8.1.2: sidecars taken beside a track 0.3 s ahead landed
            // 0.3 s late once it was fixed, and a cue the fix deleted came back on the import). Where the track starting the file is one this pass removes (an
            // empty or duplicate track) the line asks for no edit, and promises nothing: another may start the file once it is gone. A file-API pass whose
            // write skips (apiWriteSkips) removes no track.
            const refuseAhead = (s) => {
                const l = subtitleLead(s, streams, file.ffProbeData.format);
                if (l.lead <= SUBTITLE_LEAD_MAX_S) return false;
                ahead += 1;
                const gone = !apiWriteSkips && l.holder && l.holder !== 'self' && dupes.dropIdx.includes(l.holder.index);
                const next = gone ? `this pass removes subtitle stream ${l.holder.index}; requeue to check again` : `${leadRemedy(l)}, then requeue`;
                response.infoLog += `${gone ? '☑' : '☒'}${streamTag(s.index)} ${leadWords('subtitle', l)} - a sidecar of it would land every cue`
                    + ` ${l.lead.toFixed(2)} s late once the file is remuxed, so not extracting it, keeping the embedded subtitle - ${next}\n`;
                return true;
            };
            // A stream ffmpeg cannot read whole (cueLoss) is neither written to a sidecar nor taken out of the file, and a styled one's
            // fonts stay with it. A bundle copies the packets as they are, but the import reads its subtitle out and refuses one it cannot
            // decode, so a bundle is no exception (measured on 8.1.2: a Windows-1252 ASS bundled and stripped with its font was refused on
            // every import). Asked under remove_source=true before anything is renamed or replaced for the stream, and otherwise only
            // where a sidecar is about to be written, so a finished extract whose subtitles stay in the file pays no probe.
            const refuseUnreadable = (s) => {
                const l = cueLoss(s.index);
                if (!l) return false;
                unread += 1;
                response.infoLog += `☒${streamTag(s.index)} ffmpeg reads only ${l.cues - l.lost} of this subtitle's ${l.cues} cues - the rest are not`
                    + ' UTF-8 text (a legacy character set such as Windows-1252?); not extracting it, keeping the embedded subtitle\n';
                return true;
            };
            // Whether a styled subtitle holds any cue: the shared text read (embeddedEmptyIdx) of a track it read, or for any other - one ffmpeg cannot
            // decode, or every track where the read could not run - cueLoss's packet listing (cueCount); 'unknown' when neither can say.
            const styledCues = (s) => {
                if (embeddedTextHashes(streams) && embeddedSpan.has(s.index)) return embeddedEmptyIdx.has(s.index) ? 'none' : 'some';
                const n = cueCount(s.index);
                return n === null ? 'unknown' : n > 0 ? 'some' : 'none';
            };
            // A styled subtitle with no cue is never bundled: a Matroska file of a subtitle track with no events reads as "End of file" (measured on 8.1.2:
            // the bundle of such a track and its font, 774 kB, failed every import), so the fonts would leave the video in a file nothing reads. Under
            // remove_source=true it goes as an empty track, as deduplicate=enabled_checkmedia takes one out; otherwise it stays, said. One whose cues
            // cannot be counted is kept with its fonts, unbundled, for a later pass. True when this has dealt with the stream. Kept under
            // remove_source=false, it is read again on every extract pass - embeddedTextHashes' read of the file (one pass: 0.3 s on an 885 MB mkv locally,
            // the whole file over SMB; one more per text track beside a track ffmpeg cannot decode), where remove_source=true reads it once. Accepted: the
            // only memo would be a tag, which costs a remux of its own.
            const refuseCueless = (s) => {
                const cues = styledCues(s);
                if (cues === 'some') return false;
                if (cues === 'unknown') {
                    unsure += 1;
                    response.infoLog += `☒${streamTag(s.index)} Could not read whether this styled subtitle holds any text - not bundling it, keeping it`
                        + ' and its fonts in the video\n';
                } else if (removeSource) {
                    // Counted as a removal even where the write skips, so the pass ends on that skip's line rather than as one with nothing to do.
                    removedIndices.add(s.index);
                    if (!apiWriteSkips) {
                        response.infoLog += `☐${streamTag(s.index)}[remove_source=true] Removing this subtitle stream - it carries no subtitle text at`
                            + ' all, so there is nothing to bundle\n';
                    }
                } else {
                    blank += 1;
                    response.infoLog += `☑${streamTag(s.index)} Not extracting this subtitle - it carries no subtitle text at all, so there is nothing`
                        + ' to bundle\n';
                }
                return true;
            };
            const placeJobs = [];
            // On the direct-write route the caption read is extra inputs and outputs of this pass's own ffmpeg run (ccPresetInputs); on the API route it runs
            // in-plugin after the stream loop, ahead of the subtitle jobs (ccReadViaApi). ccRecord is a SET because the awk_cc states genuinely combine and
            // only one value is written, so a single-token overwrite would erase whichever came first. In THIS branch the read memo (decoded/decoded2 and the
            // fingerprint) can combine with removed or strip on the API route; a recorded `none` short-circuits the strip/defer block below, because an empty
            // channel never owes a strip. ccPlaced earns the removal: on the API route the caption srt is uploaded BEFORE the preset returns (a rejected upload
            // must not be followed by a strip that leaves the captions nowhere). On the direct-write route ccPlaced deliberately stays false, so the
            // fresh-extract pass never strips - the strip is owed on a later pass via stripOwed, once the sidecar is proven to hold cues.
            let ccInput = ''; const ccRecord = new Set(); let ccPlaced = false; let ccPlacedNames = [];
            if (ccPlan.job && !placeViaApi()) {
                ccInput = ccPresetInputs(ccPlan.job.fields, ccVideo.index);
                // The read's own memo, on the same output: the next pass only trusts a sidecar once a finished read stands behind it.
                if (canRecord) for (const t of ccReadTokens(ccPlan.job.fields)) ccRecord.add(t);
                sidecarOut += ` ${ccPresetOutputs(ccPlan.job.fields)}`;
                wrote += ccPlan.job.fields.length;
                // Deliberately does NOT authorise the strip: ffmpeg exits 0 on an empty caption decode, writing a 0-byte srt while the same command would
                // delete the SEI - captions gone with nothing holding them. The next pass reads this sidecar, proves it has cues, and owes the strip then.
                response.infoLog += `☐${streamTag(ccVideo.index)}[embedded_cc=enabled] Reading the embedded closed captions -> ${
                    ccPlan.job.fields.map(ccNameOf).join(', ')} as plain text, without their italics or positioning (decodes the video once per caption`
                    + ' field, so this pass is slower than an ordinary extract)\n';
            }
            // The sidecars whose subtitle this pass takes OUT of the file - each leaves the import marker too (see the preset below).
            const extractedRels = new Set();
            // What a subtitle taken out of the file loses with it, said as it goes. Its language's region: the sidecar is named for the language code ffprobe
            // reads (sidecarLangToken), and the BCP-47 form only mediaInfo reads (languageRegionLost) is not restated in a later plugin's name or tag. Its
            // default flag: a sidecar name records none (DISP_IGNORE), and an import flags only the subtitle it writes first, by itself (readBackDispositions).
            // Whether it will is not knowable here - the import is a later run with its own settings (only_languages, embedded_cc) over whatever sidecars the
            // review left - so the line says where an import restores the flag rather than predicting it.
            const extractLoss = (s) => {
                const region = languageRegionLost(s);
                return (region ? `☒${streamTag(s.index)}[remove_source=true] The subtitle language's region (${logSafe(region, 32)}) is lost - its sidecar`
                    + ` is named for the code alone (${sidecarLangToken(s)}); clean_and_remux run first with method_tag_language=bcp47 keeps it\n` : '')
                    + (s.disposition?.default === 1 ? `☒${streamTag(s.index)}[remove_source=true] The subtitle's default flag is not kept - its sidecar name`
                        + ' records none; an import flags it again only by writing it first: into an mp4 or mov, or into Matroska as the first of two or more'
                        + ' sidecars, none of them a styled .mks bundle or carrying a role such as forced or SDH\n' : '');
            };
            // An eia_608 stream is written as plain text (CC_STREAM_ENCODER), without the positioning its captions carry.
            const plainCc = (s) => (CC_STREAM_SUBS.includes(codecNameOf(s)) ? ' as plain text, without its caption positioning' : '');
            // A stream named beside a matroska TITLE SimpleTag leaves the file with its sidecar named after its one name
            // (trackNameBesideTitleTag): where that is the Name alone, the tag's text goes with the stream, and any role only the
            // tag gave (titleTagFate) - said where the stream is taken out, unless the sidecar kept is the previous sub_worker's
            // spelling, whose title holds the tag's text beside the Name ('Name / TITLE') for the import to restore.
            const titleTagGoes = (st, kept) => {
                const tokened = new Set(DISPOSITIONS.filter((d) => handlerOnlyDisp(d, st)).map((d) => dispositionTypes[d.ff].tag));
                const { joined } = titleTagFate(st);
                const lost = titleTagFate(st).lost.filter((t) => !tokened.has(t));
                const keeps = String(parseSidecar(kept)?.title || '').split(' / ').includes(tagForms(titleTagText(st))[0]);
                if (!trackNameBesideTitleTag(st) || joined || keeps) return '';
                return `☒${streamTag(st.index)}[remove_source=true] The sidecar carries the track name ${quotedName(trackNameBesideTitleTag(st))}, so the TITLE`
                    + ` tag "${logShown(titleTagText(st))}" beside it is dropped`
                    + `${lost.length ? ` with its ${lost.join(' and ')} role${lost.length > 1 ? 's' : ''}` : ''}\n`;
            };
            // The names each stream takes by name - its current spelling, and the previous sub_worker's titled or role-token one - mapped to its index;
            // no other stream adopts one of them by its text (sidecarByText), or two would share one file and remove_source strip both. The caption
            // sidecars' names are the captions', at the video's index, the visible ones only under remove_source=true (ccCaptionNames).
            const claimedBy = new Map(ccCaptionNames.map((n) => [n, ccVideo.index]));
            for (const st of eligible) {
                const b = fontIndices.length > 0 && isStyledSub(st.codec_name);
                claimedBy.set(sidecarBasename(sidecarView(st), b), st.index);
                const own = earlierSidecarNames(foldRetag(st), sidecarView(st), b, null).find((c) => c.own && !c.byText);
                if (own) claimedBy.set(own.name, st.index);
            }
            for (const s of eligible) {
                const { enc } = TEXT_SUB[codecNameOf(s)];
                // A WebVTT copies out through VTT_EMPTY_CUE_DROP, as every write of one does.
                const encArgs = ['-c:s', enc, ...(codecNameOf(s) === 'webvtt' ? ['-bsf:s:0', VTT_EMPTY_CUE_DROP] : [])];
                const bundle = fontIndices.length > 0 && isStyledSub(s.codec_name);
                if (refuseAhead(s)) continue;
                if (removeSource && refuseUnreadable(s)) continue;
                if (removeSource && bundle && refuseCueless(s)) continue;
                // Spelled from sidecarView's stream (sidecarTitleOf); a track named only by its handler takes that name as a title token. Its cut is reported
                // below only if the extract keeps this name, not an earlier spelling.
                const view = sidecarView(s);
                const spelledCut = sidecarNameWithCut(view, bundle);
                const { name: spelled, roleTokens: cutRoles, rolesLost: cutLost, budget: cutBytes, flagsLost } = spelledCut;
                const cutSpelling = spelledCut.truncated ? spelled : null;
                const earlier = earlierSidecarNames(foldRetag(s), view, bundle, removeSource ? carryView(s) : null).filter((c) => c.name !== spelled);
                const claimed = new Set([...claimedBy].filter(([n, i]) => i !== s.index && (removeSource || !ccVisibleNames.includes(n))).map(([n]) => n));
                // Whether the current name can be written at all: the refusals below keep the stream, so no earlier file is renamed for a name they refuse.
                const nameWritable = Buffer.byteLength(spelled, 'utf8') <= NAME_BYTE_CAP && pathIsPresetSafe(libPathOf(spelled));
                const { name, remoteAnswer, remoteVerdict, emptyLeft, oldLeft, stray }
                    = adoptExistingSidecar(s, spelled, bundle, earlier, claimed, nameWritable);
                // A remove_source=true import restores the track from its sidecar's name and folds the files holding its text, so a file this node can neither
                // rename nor delete keeps the stream while it stands (measured: an empty title-less spelling written over on the file API became the track's
                // only copy, and the import brought it back with no title; an old spelling beside the current name brought back its title and flags).
                if (oldLeft.length) {
                    const many = oldLeft.length > 1;
                    response.infoLog += `☒${streamTag(s.index)}[remove_source=true] ${oldLeft.join(', ')} from an earlier run ${many ? 'hold' : 'holds'} this`
                        + ` track's text under ${many ? 'names' : 'a name'} it had before, and this node cannot rename ${many ? 'them' : 'it'} - delete`
                        + ` ${many ? 'them' : 'it'} and requeue; keeping the embedded subtitle until then\n`;
                }
                if (emptyLeft.length) {
                    const many = emptyLeft.length > 1;
                    response.infoLog += `☒${streamTag(s.index)}${removeSource ? '[remove_source=true]' : ''} ${emptyLeft.join(', ')} from an earlier run`
                        + ` ${many ? 'are' : 'is'} empty, and this node cannot delete ${many ? 'them' : 'it'} - delete ${many ? 'them' : 'it'}`
                        + `${removeSource ? ' and requeue; keeping the embedded subtitle until then' : ''}\n`;
                }
                for (const x of stray) {
                    const tag = `☒${streamTag(s.index)}[remove_source=true] ${x.name} from an earlier run holds`;
                    if (!x.shared) oldLeft.push(x.name);
                    response.infoLog += x.shared ? `${tag} this track's text, which another track holds too, so neither takes it - left as it is\n`
                        : `${tag} text this track does not (an edit?), and the import would bring it back beside the track - if it is your edit of this`
                        + ` track, rename it to ${name} to make it this track's sidecar, or give it a title of its own to bring it back as a track of its own,`
                        + ' and requeue; keeping the embedded subtitle until then\n';
                }
                // The bytes the title had are the 255-byte cap's leftover before any role token took its share.
                if (name === cutSpelling) {
                    titleTruncated = true;
                    const room = cutBytes > 0 ? `has only the ${cutBytes} bytes the ${NAME_BYTE_CAP}-byte filename limit leaves it`
                        : `has no room under the ${NAME_BYTE_CAP}-byte filename limit`;
                    const tokens = (list) => list.map((t) => `.${t}`).join(' and ');
                    if (cutRoles.length) {
                        response.infoLog += `☒${streamTag(s.index)} The title in ${name} ${room}, too few for its role words - ${tokens(cutRoles)} in the name`
                            + ` ${cutRoles.length > 1 ? 'keep those roles' : 'keeps that role'}\n`;
                    }
                    if (cutLost.length) {
                        response.infoLog += `☒${streamTag(s.index)} The title in ${name} ${room}, too few for its role words, and the name has no room for`
                            + ` ${tokens(cutLost)} either - ${cutLost.length > 1 ? 'those roles are' : 'that role is'} lost\n`;
                    }
                }
                // A flag's token the name has no room for (sidecarBasename) is a flag the import cannot restore, so under remove_source=true the stream stays.
                const flagKeep = name === spelled && flagsLost.length > 0;
                if (flagKeep) {
                    const many = flagsLost.length > 1;
                    const which = flagsLost.map((t) => `.${t}`).join(' and ');
                    response.infoLog += `☒${streamTag(s.index)}${removeSource ? '[remove_source=true]' : ''} ${name} has no room under the`
                        + ` ${NAME_BYTE_CAP}-byte filename limit for ${which}, the token${many ? 's' : ''} of ${many ? 'roles' : 'a role'} this track has,`
                        + ` so it is written without ${many ? 'them' : 'it'}${removeSource
                            ? ' - keeping the embedded subtitle, which the sidecar cannot restore in full; rename the video shorter and requeue' : ''}\n`;
                }
                // The stream stays in the file while any of the above stands (removedIndices, and a placement's keep).
                const keepStream = emptyLeft.length > 0 || oldLeft.length > 0 || flagKeep;
                const full = libPathOf(name);
                // An earlier run's leftover at this name that is judged unusable below (empty, or incomplete under remove_source=true) is replaced:
                // deleted first unless placeViaApi writes over it. One this node cannot delete keeps the stream - false, and the caller moves on.
                const replaceLeftover = (adj, tag = '') => {
                    const shown = onDiskName(name);   // read before the unlink takes the entry away
                    if (!placeViaApi()) {
                        try { fs.unlinkSync(full); } catch (e) {
                            refused += 1;
                            response.infoLog += `☒${streamTag(s.index)} An ${adj} ${shown} from an earlier run could not be deleted to extract it again -`
                                + ' delete it and requeue, keeping the embedded subtitle\n';
                            return false;
                        }
                    }
                    response.infoLog += `☐${streamTag(s.index)}${tag} Replacing ${shown} - an earlier run left it ${adj}\n`;
                    return true;
                };
                // The path goes into the quoted "${full}" token of the extract preset, so it has to survive Tdarr's quote-aware tokenizer
                // (pathIsPresetSafe). Only the library directory can fail that - the name we build is already sanitised - and a directory has to stay
                // literal, so the extract is skipped instead. The stream is NOT recorded in removedIndices either: a refused extract must never strip the
                // embedded track, which would then be the only remaining copy.
                if (!pathIsPresetSafe(full)) {
                    refused += 1;
                    response.infoLog += `☒${streamTag(s.index)} Library directory has a quote, control char or <io> - cannot write ${name} safely, `
                        + 'keeping the embedded subtitle\n';
                    continue;
                }
                // The byte budget is checked on the FINISHED name, not just on the title encodeTitleCapped trims: an untitled stream skips that call
                // entirely, and even with a title the fit loop can only trim to empty, so a video whose own basename runs past ~244 bytes overflows on its
                // own. The sidecar and the strip are outputs of ONE ffmpeg command, so an over-long name does not merely lose the sidecar - ffmpeg answers
                // "File name too long" (exit 193 on macOS, verified on jellyfin-ffmpeg 8.1.2) and the whole extract dies, quarantining a file that re-fails on
                // every requeue while the log line above it claims the extract was queued. Refused per sidecar, exactly as an unsafe path is. NOT fixed by
                // trimming videoBase: parseSidecar anchors on it (startsWith(`${videoBase}.`), then slices at videoBase.length + 1), so a trimmed name would
                // extract, strip the embedded track, and then be unrecognisable for reimport - a quiet round-trip break in place of a loud refusal.
                if (Buffer.byteLength(name, 'utf8') > NAME_BYTE_CAP) {
                    refused += 1;
                    response.infoLog += `☒${streamTag(s.index)} Sidecar name would be ${Buffer.byteLength(name, 'utf8')} bytes, over the `
                        + `${NAME_BYTE_CAP}-byte filesystem limit - rename the video shorter and requeue, keeping the embedded subtitle\n`;
                    continue;
                }
                // A node placing through the API needs a server-side destination; with no translator claiming the path there is none at all, and the
                // extract is refused exactly as an unsafe path is. The existence test below is independent of that: it reads locally through any resolved
                // mount, and only asks the server when there is no library view to read.
                const remoteDest = placeViaApi() ? serverDestFor(name) : '';
                if (placeViaApi() && !remoteDest) {
                    refused += 1;
                    response.infoLog += `☒${streamTag(s.index)} No path translator maps this library directory back to the server - cannot write ${name}, `
                        + 'keeping the embedded subtitle\n';
                    continue;
                }
                // An existing sidecar is preserved (never overwrite the user's edits). The 0-byte-means-absent test guards ONE thing: an extract ffmpeg
                // aborted mid-write leaves a 0-byte file, and trusting it before stripping the embedded source would lose the subtitle - so re-extract. But
                // that protection only matters when the source WILL be stripped (removeSource). ffmpeg also writes a genuinely 0-byte srt for a cue-less
                // subtitle stream (measured on jellyfin-ffmpeg 8.1.2), so with removeSource=false the stream is never removed and a cue-less srt would
                // re-extract the identical 0-byte sidecar every pass - Tdarr errors the second identical preset as an infinite transcode loop. When nothing
                // will be stripped, plain existence is enough to mean "already handled", which breaks that loop. On the API route an UNCONFIRMED answer
                // is neither: extracting would upload over a sidecar that may be there, so the stream waits - for this job's next cycle when this pass runs a
                // preset, and otherwise for a requeue, since the pass then fails the file (see the endings below).
                const remote = readViaApi() ? (remoteAnswer || sidecarExistsRemote(remoteDest)) : null;
                if (remote && remote.state === 'unknown') {
                    deferred += 1;
                    response.infoLog += remote.unreadable
                        ? `☒${streamTag(s.index)}[remove_source=true] ${name} in the library is not text ffmpeg can read whole (it holds a NUL`
                            + ' character); keeping the embedded subtitle (save it as UTF-8)\n'
                        : `☒${streamTag(s.index)} Could not confirm whether ${name} is already in the library (${remote.why}) - `
                            + 'not overwriting it, keeping the embedded subtitle for a later pass\n';
                    continue;
                }
                // A symbolic link at the name (isSymlinkAt) is refused - neither trusted as the sidecar nor written through. Only a local view can see one.
                if (!remote && isSymlinkAt(full)) {
                    refused += 1;
                    response.infoLog += `☒${streamTag(s.index)} ${name} in the library is a symbolic link - not extracting through it, since it could point `
                        + 'anywhere; remove it and requeue, keeping the embedded subtitle\n';
                    continue;
                }
                // A file at the name over SIDECAR_HASH_MAX ('over') is there, never judged: it keeps the trust a file with bytes always had.
                let alreadyExtracted = remote ? remote.state === 'present' || remote.state === 'over'
                    : (removeSource ? fileHasBytes(full) : fs.existsSync(full));
                // A file here that holds no text while the stream has cues is replaced under remove_source=false too: it holds nothing to lose, and an import
                // would take it for the stream (emptyCopyAt). A cue-less stream's own empty sidecar is its extract, and stays (or every pass would write it
                // again, an identical preset Tdarr errors as a loop).
                if (!remote && !removeSource && alreadyExtracted && emptyCopyAt(s, full, name, bundle, streams)) {
                    if (!replaceLeftover('empty')) continue;
                    alreadyExtracted = false;
                }
                // The hold a copy cut short of this stream (existingSidecarVerdict's 'short') puts on it, the copy on disk named as `shown`.
                const holdShort = (shown, verdict) => {
                    held += 1; shortRels.add(shown);
                    response.infoLog += `☒${streamTag(s.index)}[remove_source=true] ${shown} already on disk has its last cue at`
                        + ` ${verdict.last.toFixed(2)} s ${verdict.inside ? 'and stops partway through this subtitle\'s cue there'
                            : verdict.lacks ? `and lacks the last ${plural(verdict.lacks, 'cue', `${verdict.lacks} cues`)} of this subtitle`
                                : `but this subtitle's is at ${verdict.streamLast.toFixed(2)} s`} - a run that failed partway, or an edit that cut the end,`
                        + ' so it cannot be trusted with the only copy; keeping the embedded subtitle - delete it, or move it out of'
                        + ' the library if the cut is your own edit, and requeue to extract the whole subtitle\n';
                };
                // A stream ahead of this one that an earlier cycle stripped moves it up, leaving that cycle's copy of it under its old index: a file whose name
                // differs from this one only in its s<N> token (atIndex), at another subtitle's own name too unless it holds that one's whole subtitle. One
                // cut short holds the stream as at the name, so the import still finds the track to hold the copy back against, where it took it in as a
                // partial track without a word (measured on 8.1.2: a killed extract's bundle holding 98 of 1200 cues, renumbered once the empty srt ahead of
                // it was extracted and stripped; of two untitled eng srt tracks, the 4000-cue one's cut copy at the 40-cue one's name, once the 4000-cue
                // track was stripped beside it). One that is a stripped track's only copy is 'other' and holds nothing. Only a node that can list the library
                // looks: the file API route's own placement uploads only a finished extract, which the server renames into place.
                if (removeSource && !remote && !fileHasBytes(full)) {
                    let listed = [];
                    try { listed = fs.readdirSync(workLibDir()).sort(); } catch (e) { listed = []; }
                    const ownerOf = (n) => (claimedBy.has(n) ? streams.find((x) => x.index === claimedBy.get(n)) : null);
                    const cut = listed.filter((n) => n !== name && atIndex(n, s.index) === name && !isSymlinkAt(libPathOf(n)) && fileHasBytes(libPathOf(n)))
                        .map((n) => [n, existingSidecarVerdict(s, n, bundle, streams), ownerOf(n)]).find(([n, v, o]) => v.state === 'short'
                            && (!o || (o !== s && isTextSub(o) && existingSidecarVerdict(o, n, bundle, streams).state !== 'whole')));
                    if (cut) { holdShort(cut[0], cut[1]); continue; }
                }
                // remove_source is about to strip the stream this name copies, so a file already there must HOLD it (existingSidecarVerdict; on the file API
                // route, a copy downloaded to judge). An interrupted run's leftover is replaced - deleted first on the direct-write route, since ffmpeg aborts
                // the whole run rather than overwrite an output, and uploaded over through a read-only mount or the file API - and one cut short, unreadable or
                // another subtitle's keeps the stream. The last can be that subtitle's only copy, so its line never says to delete it: given a title of its
                // own it is no stream's name, the next extract writes this one whole, and the import brings both back. Unjudged, when either side cannot be
                // read, a file with bytes keeps the trust it always had.
                if (removeSource && (remote ? remote.state === 'present' : fs.existsSync(full))) {
                    const verdict = !remote ? existingSidecarVerdict(s, name, bundle, streams)
                        : remoteVerdict && remoteVerdict.name === name ? remoteVerdict.verdict : existingSidecarVerdictRemote(s, name, bundle, streams);
                    if (verdict.state === 'short') { holdShort(onDiskName(name), verdict); continue; }
                    if (verdict.state === 'other') {
                        held += 1;
                        otherHolds.push({ rel: onDiskName(name), at: response.infoLog.length,
                            line: `☒${streamTag(s.index)}[remove_source=true] ${onDiskName(name)} already on disk holds neither this subtitle's text nor`
                                + ' its cue times - another subtitle\'s copy, or an edit of both, so it cannot be trusted with the only copy;'
                                + ' keeping the embedded subtitle - give it a title of its own to import it as a track of its own, or move it out of'
                                + ' the library, and requeue\n' });
                        continue;
                    }
                    if (verdict.state === 'unreadable') {
                        held += 1;
                        response.infoLog += `☒${streamTag(s.index)}[remove_source=true] ${onDiskName(name)} already on disk is not text ffmpeg can read`
                            + ' whole (it holds a NUL character); keeping the embedded subtitle (save it as UTF-8)\n';
                        continue;
                    }
                    if (remote ? verdict.state === 'aborted' : leftIncomplete(verdict, name)) {
                        if (!replaceLeftover('incomplete', '[remove_source=true]')) continue;
                        alreadyExtracted = false;
                    } else alreadyExtracted = true;
                }
                // A styled bundle already on disk becomes its fonts' only copy once the stream leaves, so it must hold every font the file does, byte for
                // byte (attachmentHashes): one the file gained since keeps the stream, and with it every font, as the holds above do. Unread hashes keep the
                // trust a bundle on disk always had. Only a node that can read the library compares.
                if (alreadyExtracted && bundle && !remote && removeSource && !keepStream) {
                    const atts = streams.filter((x) => codecTypeOf(x) === 'attachment');
                    const own = attachmentHashes(String(file._id || file.file || libFilePath || ''));
                    const disk = attachmentHashes(full);
                    const lack = own && disk && own.length === atts.length ? fontIndices.map((idx) => own[atts.findIndex((x) => x.index === idx)])
                        .filter((a) => a && a.hash && !disk.some((d) => d.hash === a.hash)) : [];
                    if (lack.length) {
                        held += 1;
                        response.infoLog += `☒${streamTag(s.index)}[remove_source=true] ${onDiskName(name)} already on disk does not hold the file's`
                            + ` ${fontWords(lack)}, so it cannot be trusted with the only copy; keeping the embedded subtitle and its fonts - move the`
                            + ' bundle out of the library and requeue to extract one holding every font\n';
                        continue;
                    }
                }
                if (alreadyExtracted) {
                    skipped += 1; response.infoLog += `☑${streamTag(s.index)} Sidecar already exists, not overwriting: ${onDiskName(name)}\n`;
                    // The stream still leaves the file (its text is in that sidecar), which is a change, so it gets a ☐ line of its own - unless the
                    // file-API write skips (apiWriteSkips).
                    if (removeSource && !keepStream && !apiWriteSkips) {
                        sayAtWrite(`☐${streamTag(s.index)}[remove_source=true] Removing the subtitle from the file - its text is already in`
                            + ` ${onDiskName(name)}\n`);
                    }
                    if (removeSource && keepStream) held += 1;   // kept for the reason said above, so the pass does not read as done
                }
                // While an old spelling this node cannot rename holds the track's text, no NEW name is written: an import before the user deletes it would mux
                // the new file beside the kept stream and the old one (measured: three copies of a styled bundle under the default deduplicate). A file at the
                // current name judged empty or incomplete above is still written over, the stream kept (keep): left as it was, every import would take it,
                // empty or cut short, for the track (an empty one: emptyCopyAt).
                else if (oldLeft.length && !(remote ? remote.empty : fs.existsSync(full))) { held += 1; continue; }
                else if (!removeSource && refuseUnreadable(s)) continue;
                else if (!removeSource && bundle && refuseCueless(s)) continue;
                // API placement: the extraction is deferred to placeSidecars after the loop, so this stream's removedIndices entry and its bundled tally
                // wait for the server's answer - nothing may be stripped until the sidecar is confirmed in the library.
                else if (placeViaApi()) {
                    const ffArgs = bundle ? ['-map', `0:${s.index}`, ...fontIndices.flatMap((i) => ['-map', `0:${i}`]), '-c', 'copy', '-f', STYLED_BUNDLE.fmt]
                        : ['-map', `0:${s.index}`, ...encArgs];
                    placeJobs.push({ name, dest: remoteDest, args: ffArgs, index: s.index, bundle, keep: keepStream });
                    continue;
                }
                // A bundle is muxed with -c copy so the subtitle and every font stay byte-exact; matroska auto-detects .mkv but NOT .mks, so -f is required.
                else if (bundle) {
                    sidecarOut += ` -map 0:${s.index}${fontMaps} -c copy -f ${STYLED_BUNDLE.fmt} "${full}"`; wrote += 1;
                    atWrite += `☐${streamTag(s.index)} Extract -> ${name} (styled subtitle bundled with ${fontIndices.length} font${
                        fontIndices.length === 1 ? '' : 's'})\n`;
                }
                else {
                    sidecarOut += ` -map 0:${s.index} ${encArgs.join(' ')} "${full}"`; wrote += 1;
                    atWrite += `☐${streamTag(s.index)} Extract -> ${name}${plainCc(s)}\n`;
                }
                if (bundle) bundled += 1;
                if (removeSource && !keepStream) {
                    removedIndices.add(s.index); extractedRels.add(name);
                    if (!apiWriteSkips) sayAtWrite(titleTagGoes(s, name) + extractLoss(s));
                }
            }
            for (const o of otherHolds.reverse()) {
                if (!shortRels.has(o.rel)) response.infoLog = `${response.infoLog.slice(0, o.at)}${o.line}${response.infoLog.slice(o.at)}`;
            }
            // The route line a pass whose write skips held back (mountNote), said ahead of its first placement.
            if (apiWriteSkips && (placeJobs.length || (ccPlan.job && !ccNoRead))) response.infoLog += mountNote;
            // API placement: the caption read runs first, one field per call (ccReadViaApi). The empty-field answer arrives here as placeSidecars' `empty`
            // set: the decode ran and found no caption text, which is worth recording so no later pass repeats it - read as a set membership, never sniffed
            // out of the failure prose. Both fields empty is the `none` verdict. The read is known to have finished (it ran in-plugin, synchronously), so it is
            // recorded as the direct-write route records it - without the memo, every later pass would see the sidecar through a read-only mount as an
            // interrupted read's prefix it cannot remove. With remove_source off this costs one tag-only mux on this pass; the file then settles. A pass on a
            // container that refuses the video's copy holds the read back (ccNoRead).
            if (ccPlan.job && placeViaApi() && !ccNoRead) {
                const res = ccReadViaApi(ccPlan.job.fields);
                response.infoLog += ccApiLines(res, ' - keeping them in the video so a later pass can retry');
                if (res.failed && ccHas(CC_TOKENS.strip)) ccOwedReadStop();
                if (ccApiBothEmpty(res)) {
                    response.infoLog += `☒${streamTag(ccVideo.index)}[embedded_cc=enabled] The caption channel carries no caption text${ccMemoTail()}\n`;
                    if (canRecord) ccRecord.add(CC_TOKENS.none);
                }
                if (canRecord) for (const t of ccApiTokens(res)) ccRecord.add(t);
                ccPlacedNames = res.placed;
                ccPlaced = res.placed.length > 0;   // the server confirms it holds caption text, which is what the bitstream removal below waits on
                wrote += res.placed.length;
            }
            // Then the deferred subtitle extractions, in one ffmpeg pass, each result uploaded to the library. Only a sidecar the server confirms in place
            // counts as written and earns its stream a removal - a failure logs ☒ and keeps that subtitle embedded, so the worst case is an unextracted
            // subtitle rather than a lost one.
            let placedNames = ccPlacedNames;
            if (placeJobs.length) {
                const { placed, failed } = placeSidecars(placeJobs);
                for (const j of placeJobs) {
                    if (!placed.has(j.name)) {
                        // Counted only for a SUBTITLE STREAM: `refused` drives the "asked for an extraction and left nothing in the library" failure below,
                        // and a caption placement that did not land leaves no subtitle un-extracted - it leaves the captions where they already were, for
                        // the next pass to retry. Failing the file over a transient server condition would quarantine an undamaged video.
                        refused += 1;
                        response.infoLog += `☒${streamTag(j.index)} Could not place ${j.name} in the library - ${failed.get(j.name)}, `
                            + 'keeping the embedded subtitle\n';
                        continue;
                    }
                    wrote += 1;
                    if (j.bundle) bundled += 1;
                    const placedSub = streams.find((st) => st.index === j.index) || {};
                    if (removeSource && !j.keep) {
                        removedIndices.add(j.index); extractedRels.add(j.name);
                        if (!apiWriteSkips) response.infoLog += titleTagGoes(placedSub, j.name) + extractLoss(placedSub);
                    }
                    const bundleNote = j.bundle ? ` (styled subtitle bundled with ${fontIndices.length} font${fontIndices.length === 1 ? '' : 's'})` : '';
                    response.infoLog += `☑${streamTag(j.index)} Extracted -> ${j.name}${bundleNote}${plainCc(placedSub)}\n`;
                }
                placedNames = placedNames.concat(placeJobs.filter((j) => placed.has(j.name)).map((j) => j.name));
            }
            // Seed the import list with what just landed, so a node that can only reach the library by name has somewhere to look (see seedSubtitleList).
            if (unmappedMode === 'text_file' && (placeJobs.length || (ccPlan.job && placeViaApi()))) {
                const why = placedNames.length ? seedSubtitleList(placedNames) : LIST_SEED_NOTHING;
                if (!why) response.infoLog += `☑[method_unmapped=text_file] Created ${subtitleListName} listing ${
                    placedNames.length} sidecar${placedNames.length === 1 ? '' : 's'} - edit it to add your own\n`;
                else if (why !== LIST_SEED_EXISTS && why !== LIST_SEED_NOTHING) response.infoLog += `☒[method_unmapped=text_file] Could not create ${
                    subtitleListName} - ${why}\n`;
            }
            // The fonts leave with the styled subtitles that need them, but only once a bundle actually holds them (bundled) and no styled subtitle is
            // left behind to use them - one kept by only_languages, or every track kept by remove_source=false. Removing them here just makes the
            // container consistent a pass earlier: with no ASS/SSA left they are orphaned, and clean_and_remux would remove them anyway.
            if (removeSource && bundled
                && !streams.some((s) => codecTypeOf(s) === 'subtitle' && isStyledSub(s.codec_name) && !removedIndices.has(s.index))) {
                for (const idx of fontIndices) removedIndices.add(idx);
                if (!apiWriteSkips) {
                    sayAtWrite(`☐[remove_source=true] Removing ${fontIndices.length} font attachment${
                        fontIndices.length === 1 ? '' : 's'} - now archived in the styled-subtitle bundle\n`);
                }
            }
            if (titleTruncated) response.infoLog += '☒A subtitle title was too long for the filename and was truncated\n';
            // sidecarOut rather than wrote: on the API route the sidecars are already written, and with remove_source off there is genuinely nothing left for
            // ffmpeg to do. Three endings, only one a failure: extraction ASKED FOR that left NOTHING in the library (every eligible subtitle refused), or a
            // stream left waiting on an unconfirmed answer - processFile:false there would file the video under success with the subtitles never extracted. A
            // run where some sidecars landed otherwise keeps going and carries its ☒ lines into a successful log (a partial result, not a failed one); a
            // sidecar an earlier pass placed is landed just as much as one written this pass. Removing the captions (ccStripOrDefer) is gated on ccPlaced,
            // not on a job having been PLANNED: removal may only follow a copy the library is confirmed to hold - of both fields (ccStripReady). A channel
            // proven EMPTY asks for nothing - the `none` memo already stops the decode repeating - and a request already on record is video_clean's to serve
            // (see ccPlan).
            if (((ccPlan.job && ccPlaced) || ccPlan.stripOwed) && removeSource && !ccRecord.has(CC_TOKENS.none) && !ccHas(CC_TOKENS.strip) && ccStripReady()) {
                const tok = ccStripOrDefer(removedIndices);
                if (tok) ccRecord.add(tok);
            }
            const ccMeta = ccRecord.size ? ccTagArg(...ccRecord) : '';

            // A caption strip and ccMeta count as work in their own right: on the API route the sidecars are already placed, so a caption-only run has an
            // empty sidecarOut and no removedIndices, and testing those alone would skip the pass that removes the captions from the bitstream.
            if (!sidecarOut && !removedIndices.size && !ccMeta && !ccStripAt) {
                // Nothing landed. Refused or unconfirmed alike, a skip here would file the video as not required: Tdarr schedules no later pass for it, so
                // the "wait" would be forever - and a rejected API key or a proxy answering 404 would silently stop every extraction, where failing makes the
                // misconfiguration visible and a requeue retries a transient one. A sidecar already on disk, even one cut short (held), has landed. A stream
                // waiting on an unconfirmed answer (deferred) fails the pass whatever else landed, for the same reason: with no preset there is no later
                // cycle, and a requeue finds the placed sidecars present and retries only that one.
                if (deferred || (refused && !wrote && !skipped && !held)) {
                    failFile(deferred
                        ? `${wrote || skipped || held ? 'Not every' : 'No'} subtitle could be extracted - a sidecar in the library is unconfirmed or`
                            + ' unreadable, see the reasons above; requeue once they are resolved'
                        : `No subtitle could be extracted - ${blank || unsure ? 'the rest were' : 'every eligible subtitle was'} refused, see the reasons`
                            + ' above');
                }
                // A caption read held back (ccNoRead) is still this file's work, so the pass ends on the refusal that holds it back, which asks for the remux.
                if (ccPlan.job && ccNoRead) return skip(copyRefused);
                // The tag reports the value IN EFFECT, which is not always false here: a caption read never enters removedIndices, so a run that placed only
                // captions and could neither strip them nor record the request reaches this line with removal ON - one line under the ☒ that says why.
                if (wrote) return skip(`☑[remove_source=${removeSource}] Sidecars placed in the library - nothing left to remux\n`);
                if (held || unread || unsure || ahead) {
                    const why = held ? 'a subtitle was held back' : unread ? 'ffmpeg cannot read every cue of a subtitle'
                        : unsure ? 'whether a styled subtitle holds any text could not be read' : 'a subtitle starts ahead of the video and audio';
                    return skip(`☒Nothing extracted this pass - ${why}, see the reasons above\n`);
                }
                return skip(blank ? '☑Nothing left to extract - see the lines above\n' : '☑All eligible subtitles already extracted\n');
            }

            let out = `${ccInput}${sidecarOut} -map 0`;
            out += dropMaps(removedIndices);
            out += ' -c copy';
            const keptSubs = streams.filter((s) => !removedIndices.has(s.index) && codecTypeOf(s) === 'subtitle');
            out += retagArgs(dupes.retag, keptSubs) + ccMeta;
            // The marker names what an import put INTO the file. A subtitle this extract takes out leaves the list with it, so a later import of that
            // sidecar - edited or not - is a real arrival rather than a removal the import must respect (goneSinceImport). An emptied list clears the tag.
            const markerNow = decodeMarkerEntries(getTagCI(file.ffProbeData.format?.tags || {}, SUB_MARKER_TAG));
            const markerLeft = markerNow.filter((e) => !extractedRels.has(e.rel));
            if (markerLeft.length !== markerNow.length) out += globalMetaArg(SUB_MARKER_TAG, encodeMarkerEntries(markerLeft));
            return commitWithExpected(out, streams.filter((s) => !removedIndices.has(s.index)), (st) => foldedView(dupes.retag, st), atWrite);
            // ====== END EXTRACT ======
        }

        // ====== IMPORT: sidecars -> embedded (+ safe deletion) ======
        // Whether a caption staging sidecar is in the library RIGHT NOW - either ccPlan's existence probe found it there, or this pass uploads it below - and
        // which. Only the text_file import route reads them, because that route has no directory to scan and cannot put the names into the user's list.
        let ccStaged = ccPlan.staged === true;
        let ccStagedNames = ccPlan.stagedNames || [];
        // The read memo the API placement route owes the import's -c copy pass (ccApiTokens), whether or not the import consumes a caption sidecar.
        let ccApiRead = [];
        // The caption sidecars go in together or not at all, and ccHold (its log line, '' when none) holds them all back for a pass: one imported alone
        // records `imported`, after which no pass stages the others, and lets the strip run with their text only in a hidden sidecar. Nor does a caption
        // track ever go in without `imported` beside it - on mp4, where no track carries a mark, that token is what keeps clean_and_remux's language_sub
        // from dropping it. A held pass records only the read, and ccPlan stages the sidecars again on the next pass wherever neither `imported` nor a
        // removal is on record.
        let ccHold = '';
        // The names the library's subtitle list holds as far as this pass knows, on the text_file route: what its own seed wrote, then what it read back.
        let listNames = [];
        // An import that ends with nothing to mux would leave no record of a caption read the API placement route just finished in-plugin (ccApiRead), so
        // the next pass would take the placed sidecar for an interrupted read's prefix - and through a read-only mount neither remove nor import it. So
        // each such exit spends one tag-only mux on the memo instead of skipping; the next pass reads nothing and settles.
        const endImport = (msg) => {
            if (!ccApiRead.length) return skip(msg);
            response.infoLog += msg;
            return commitWithExpected(`-map 0 -c copy${ccTagArg(...ccApiRead)}`, streams, undefined,
                '☐[embedded_cc=enabled] Recording the finished caption read so no later pass takes the sidecar for an interrupted one\n');
        };
        // On a writable library view captions reach a subtitle TRACK over two passes, and that is a reuse decision rather than a compromise: this pass only
        // reads them out to hidden staging sidecars, and the next runs those files through the ordinary import path, which already verifies content, collapses
        // duplicates against what is embedded, converts to mov_text for an mp4 target, restores metadata from the name and deletes the file afterwards. Muxing
        // the captions straight in would be a second, weaker copy of all of that. The staging files are dot-prefixed so no media server offers them in the gap
        // between the two passes. With no writable view the read runs in-plugin and falls through into this same pass (below).
        const ccReadPass = (fields) => {
            const readMemo = canRecord ? ccTagArg(...ccReadTokens(fields)) : '';   // see the extract route
            response.infoLog += `☐${streamTag(ccVideo.index)}[embedded_cc=enabled] Reading the embedded closed captions -> ${fields.map(ccNameOf).join(', ')}`
                + ' as plain text, without their italics or positioning (decodes the video once per caption field); the next pass muxes them in as subtitle'
                + ' tracks\n';
            return commitWithExpected(`${ccPresetInputs(fields, ccVideo.index)}${ccPresetOutputs(fields)} -map 0 -c copy${readMemo}`, streams);
        };
        // A pass that holds its caption read back (ccNoRead) gets none: the sidecar scan below decides - sidecars waiting to be imported skip a refused video
        // and fail a lost stream, as every import a marker-hostile container refuses does, and with none the file is skipped, its own duplicates removed
        // where only the container holds the read back.
        if (ccPlan.job && !placeViaApi() && !ccNoRead) return ccReadPass(ccPlan.job.fields);
        // With no writable library view to aim an extra ffmpeg output at, the same read runs in-plugin, one field per call, and uploads through the file API -
        // and then falls THROUGH into the import below rather than returning, because the sidecars are in the library now and this pass can still mux them.
        if (ccPlan.job && !ccNoRead) {
            const res = ccReadViaApi(ccPlan.job.fields);
            response.infoLog += ccApiLines(res, '');
            if (res.failed && ccHas(CC_TOKENS.strip)) ccOwedReadStop();
            // The finished read's memo, written with this pass's import (see the extract route): the import below normally consumes a staged sidecar and
            // records `imported`, but one it does not consume must not be taken for an interrupted read's prefix next pass and left un-imported.
            if (canRecord) ccApiRead = ccApiTokens(res);
            if (res.placed.length) {
                ccStaged = true;
                ccStagedNames = res.placed;
                // A field-2 read owed by a file with neither `imported` nor a removal on record may have field 1's sidecar waiting unimported in the
                // library, which the plan never looked up, so this pass asks for it - the staging name, then the visible one, each non-empty to count - and
                // a field 1 found there goes in beside CC3 now, behind the read on record that the owed read's plan already found not stale (ccReadStaleWhy).
                // Absent or unconfirmed, CC3 waits for the next pass, which stages both. With `imported` field 1 is a track already, and with a
                // removal an extract's sidecar, so CC3 goes in on this pass. Every later pass returns at those tokens before staging anything, so on the
                // text_file route a CC3 that cannot be read back is fetched again only if the list names it: otherwise a removal stops the file (see
                // ccMissing), and behind `imported` alone CC3 stays in the library un-imported while the captions stay in the video.
                if (!ccPlan.job.fields.includes(1) && !ccHas(CC_TOKENS.imported) && !ccHas(CC_TOKENS.strip)) {
                    const field1At = (at) => {
                        if (readViaApi()) return sidecarExistsRemote(serverDestFor(at)).state;
                        try { const st = fs.lstatSync(libPathOf(at)); return !st.isFile() ? 'unknown' : st.size ? 'present' : 'absent'; }
                        catch (e) { return e && e.code === 'ENOENT' ? 'absent' : 'unknown'; }
                    };
                    let field1 = '';
                    for (const at of [ccName, ccNameBare]) {
                        const state = field1At(at);
                        if (state === 'present') field1 = at;
                        if (state !== 'absent') break;
                    }
                    if (field1) {
                        ccStagedNames = [field1, ...res.placed];
                        response.infoLog += `☑[embedded_cc=enabled] Caption sidecar already in the library: ${field1}\n`;
                    } else {
                        ccHold = `☑[embedded_cc=enabled] ${res.placed.join(', ')} is imported on a later pass, together with the first caption field's sidecar`
                            + ' if the library holds one\n';
                        response.infoLog += ccHold;
                    }
                }
                // The list is seeded here only when there ISN'T one yet; an existing list is the user's file and is never rewritten (seedSubtitleList). A real
                // failure to create one is reported exactly as the extract route reports it; swallowing it would leave the user never told the list is missing.
                if (unmappedMode === 'text_file') {
                    const why = seedSubtitleList(res.placed);
                    if (!why) listNames = res.placed;
                    if (why && why !== LIST_SEED_EXISTS)
                        response.infoLog += `☒[method_unmapped=text_file] Could not create ${subtitleListName} - ${why}\n`;
                }
            } else if (ccApiBothEmpty(res)) {
                // An empty channel is a VERDICT and has to be memoised, exactly as the direct-write route memoises it through ccPlan.record: the tag is the
                // only thing that stops the next pass paying for the same full-video decode, and it takes a mux of its own to write. Returning here defers
                // any other import work by one pass, as the direct-write route does too - and cheaply, since that pass no longer decodes.
                response.infoLog += `☒${streamTag(ccVideo.index)}[embedded_cc=enabled] The caption channel carries no caption text${canRecord
                    ? ' - recorded it so no later pass re-reads it'
                    : ccMemoTail()}\n`;
                if (canRecord) return commitWithExpected(`-map 0 -c copy${ccTagArg(CC_TOKENS.none, ...ccApiRead)}`, streams);
            }
        }
        // The global marker VALUE lists the sidecar paths (relative to the video's directory) an earlier pass consumed, so a later pass deletes exactly what
        // it embedded (never a pre-existing collision) and never re-adds them. Tdarr only re-runs after a SUCCESSFUL mux, so a listed sidecar is safely in.
        const markerEntries = decodeMarkerEntries(getTagCI(file.ffProbeData.format?.tags || {}, SUB_MARKER_TAG));
        const importedSet = new Set(markerEntries.map((e) => e.rel));
        const markerSha = new Map(markerEntries.map((e) => [e.rel, e.sha]));
        // Import scope decided from a sidecar's NAME alone (no content, no download): the caption staging file is always ours;
        // otherwise the language must be in only_languages (or the filter is off); and a styled bundle cannot go into an mp4-family
        // target that has no font attachments. Pulled out so the marker-hostile refusal can be decided from the listed names BEFORE the
        // text_file route downloads them, and so that refusal and the found-filter below can never drift on what counts as importable.
        // The caption staging sidecar is OUR intermediate, not a subtitle the user chose to scope: captions carry no language of their own, so it is tagged
        // 'und', in nobody's only_languages list, and dropping it would strand the caption round trip (the full-video decode paid, the hidden sidecar written,
        // nothing importing it, awk_cc=imported never stamped, every later pass decoding again). Extract exempts embedded_cc from its own filter.
        const subLangInScope = (f) => isCcSidecar(f.rel) || !langFilter || langFilter.has(langMatchKey(f.lang));
        // A caption sidecar ccPlan declined (one it could not read, check, move aside or remove, or one read from another video): never imported, so
        // nothing is muxed or stripped on it.
        const ccUntrusted = (f) => ccPlan.untrusted === true && isCcSidecar(f.rel);
        // An mp4-family target carries no font attachments, so importing a styled-subtitle bundle there would embed the subtitle and strand its fonts - and
        // remove_source would then delete the only copy that has them. The bundle stays untouched on disk (the drop also keeps it out of the deletion pass);
        // remuxing the file to mkv and running import again restores it.
        const subBundleFits = (f) => !(f.bundle && isMp4);
        // The WebM muxer stores WebVTT subtitles only, and no attachments: a -c copy of anything else (srt, ass/ssa, a bundle's ass and fonts) exits 234 at
        // header write on every requeue. Converting would flatten ASS styling and break the content identity remove_source deletes on, so it is refused.
        // The caption staging sidecar never meets this rule: webm carries VP8/VP9/AV1, none of which holds embedded A53 captions, so embedded_cc has nothing to
        // stage on a webm file.
        const subWebmFits = (f) => dstContainer !== 'webm' || (!f.bundle && String(f.ext || '').toLowerCase() === 'vtt');
        // The shared scope verdict WITH its user-facing line, used by the found-filter below and by the text_file route's pre-fetch filter, so the two routes
        // can never log different reasons. Every drop says so: a sidecar that is on disk and never mentioned again is indistinguishable from one the plugin
        // never saw, and that is precisely the report a user cannot debug. Idempotent by construction (pure predicates), so a rel the pre-fetch filter already
        // passed logs nothing when the found-filter re-tests it.
        const subInScopeLogged = (f) => {
            if (ccUntrusted(f)) return false;   // ccPlan's line already says why
            if (!subLangInScope(f)) {
                // The tag echoes a free-text input, so it gets the same treatment failLangToken gives its token: control characters collapsed (a raw newline
                // would split the line into a continuation with no ☐/☑/☒ symbol) and capped, since nothing bounds the list and this line is per-sidecar.
                response.infoLog += `☑[only_languages=${logSafe(inputs.only_languages)}] Skipping ${logSafe(f.rel)} - ${logSafe(f.lang)} is not in`
                    + ' the list\n';
                return false;
            }
            if (!subBundleFits(f)) {
                response.infoLog += `☒Cannot import ${logSafe(f.rel)} - an ${dstContainer} target carries no font attachments, `
                    + 'keeping the styled-subtitle bundle on disk\n';
                return false;
            }
            if (!subWebmFits(f)) {
                response.infoLog += `☒Cannot import ${logSafe(f.rel)} - a webm target stores only WebVTT subtitles and no font attachments, so it stays on disk;`
                    + ' remux to mkv (clean_and_remux does that) and run import again\n';
                return false;
            }
            return true;
        };
        // The marker-hostile refusal message, shared by the pre-fetch check (text_file route) and the post-scan check (mapped route) so they read identically.
        // A caption read held back (ccNoRead) is named beside the sidecars it counts.
        const markerHostileMsg = (n) => `[action=import][container=${dstContainer}] ${n} sidecar${n === 1 ? '' : 's'}${ccPlan.job && ccNoRead
            ? ' and the closed captions in the video' : ''} to import, but ${dstContainer} cannot store the ${SUB_MARKER_TAG} marker that records them, so`
            + ' every later pass would import them again - remux to mkv or mp4 first (clean_and_remux does that), then run import';
        // Why an import into such a container reads no captions (ccNoRead), on a pass with no sidecar to refuse.
        const ccHostileLine = () => `☒${streamTag(ccVideo.index)}[embedded_cc=enabled] Not reading the closed captions out of the video - a .${dstContainer}`
            + ` file cannot store the ${SUB_MARKER_TAG} marker or the awk_cc memo, so their sidecars could not be imported and every pass would decode the`
            + ' video again; remux it to mkv or mp4 first (clean_and_remux does that), then run import\n';
        // A copy the write-back would also lose (copyLostSkipLine) is named ahead of the refusal: either one stops the import, and both reach the error queue.
        const failMarkerHostile = (n) => {
            response.infoLog += copyLostSkipLine(dstContainer, streams);
            failFile(markerHostileMsg(n));
        };

        // Import discovers sidecars by SCANNING the library directory, and an unmapped node has no view of it - libDir there is the node-local
        // mirror Tdarr downloads into, so the scan would read back only the video it was given. The file API cannot stand in: it addresses one
        // known path at a time (upload/download) and offers no directory listing, while a sidecar's name encodes language, flags and title, so
        // there is nothing enumerable to ask for. method_unmapped decides which of the three ways out applies. Whatever happens, a mode that
        // cannot do the job FAILS the file rather than skipping: the user asked for import, and processFile:false is Tdarr's "no work needed"
        // signal, so returning it would file the video under success and leave a silently un-imported library nobody has reason to look at.
        let listedRels = null;   // non-null once method_unmapped=text_file has supplied the names, since there is no directory to scan
        if (isUnmappedNode) {
            // method_unmapped=error is refused earlier, before ccPlan, so only mount/text_file reach here.
            if (unmappedMode === 'mount' && !mountedLib().dir) {
                failFile(`[method_unmapped=mount] Could not reach the library from this node - ${mountedLib().why}`);
            }
            if (unmappedMode === 'mount') {
                response.infoLog += `☑[method_unmapped=mount] Reading the library at ${mountedLib().dir} (via ${mountedLib().via}${
                    mountedLib().writable ? '' : ', read-only'})\n`;
            }
            // Every route says WHERE it read from, this one included - see the mapped-route note below for why that line matters.
            if (unmappedMode === 'text_file') {
                // No directory access at all here, so the list IS the discovery: each name is fetched from the server by path, and so is the list itself
                // (see downloadLibraryFile for why it has to sit at a name we can compute).
                const listDest = serverSidePath(path.join(libDir, subtitleListName));
                if (!listDest) {
                    failFile(`[method_unmapped=text_file] No path translator maps ${libDir} back to the server, so ${subtitleListName} cannot be `
                        + 'fetched');
                }
                const listLocal = path.join(libDir, subtitleListName);
                // No list is NOTHING TO IMPORT, not a failure. It is the ordinary state of most files: extract only writes one when it actually placed
                // sidecars, so a video with no text subtitles never has one - and a completed round trip deletes the list once its last entry is embedded.
                // Failing here would quarantine every such file, turning both "nothing to do" and "finished successfully" into errors. This is the same
                // outcome a mapped node reaches by scanning the folder and finding no sidecars; only the way it looks is different.
                // A name over the cap is not asked for: it reads as no list, said with its cause.
                const listDl = listNameOver ? { ok: false, serverAnswered: true } : downloadLibraryFile(listDest, listLocal, SUBTITLE_LIST_MAX);
                // A server-answered miss (curl reached it, HTTP 400/501) genuinely means no list is there - the same "nothing to import"
                // a mapped node reaches by scanning an empty folder. A transport failure (server unreachable, timed out, dropped, or no
                // server URL) is NOT that: the list may exist and we simply could not read it, so mapping it to the benign path would
                // file the video under success with a requested import silently skipped - the exact outcome the contract above says
                // import must fail on. failFile so Tdarr re-queues it, matching the mount route's unreachable failFile.
                if (!listDl.ok && !listDl.serverAnswered)
                    failFile(`[method_unmapped=text_file] Could not fetch ${subtitleListName} to find what to import - ${listDl.why}`);
                if (!listDl.ok) {
                    response.infoLog += listNameOver ? `☒[method_unmapped=text_file] ${subtitleListName} cannot exist - ${listNameOver}, so there is nothing`
                        + ` listed to import; ${LIST_NAME_REMEDY}\n`
                        : `☑[method_unmapped=text_file] No ${subtitleListName} in the library, so there is nothing listed to import`
                        + ' - extract creates one when it writes sidecars, or add it yourself with one filename per line\n';
                    listedRels = [];   // nothing to import - but the file's own duplicate subtitle streams are still worth collapsing, so fall through
                }
                if (listedRels === null) {
                    let listText = '';
                    try { listText = readTextCapped(listLocal, SUBTITLE_LIST_MAX); } catch (e) {
                        failFile(e && e.overCap ? `[method_unmapped=text_file] ${subtitleListName} is too large to be a subtitle list - ${e.message}`
                            : `[method_unmapped=text_file] Fetched ${subtitleListName} but could not read it back: ${e && e.message ? e.message : e}`);
                    }
                    const parsed = readSubtitleList(listText);
                    listNames = parsed.ok;
                    for (const [entry, why] of parsed.bad)
                        response.infoLog += `☒[method_unmapped=text_file] Ignoring "${logSafe(entry)}" in ${subtitleListName} - ${why}\n`;
                    // An empty list is the same "nothing to import" as no list at all - a user who emptied it, or left only comments, has said so. A list whose
                    // every line was REJECTED is different: those were written with intent and not one can be used, which is a mistake worth stopping on.
                    if (!parsed.ok.length && parsed.bad.length) {
                        failFile(`[method_unmapped=text_file] ${subtitleListName} lists no usable filenames - every line was rejected, see above`);
                    }
                    if (!parsed.ok.length) {
                        response.infoLog += `☑[method_unmapped=text_file] ${subtitleListName} lists no filenames, so there is nothing to import - `
                            + 'add one filename per line\n';
                        listedRels = [];
                    } else {
                        // A marker-hostile target refuses this import anyway (the canRecord check below), and on this route that refusal would otherwise come
                        // only AFTER downloading every listed sidecar. Decide it from the NAMES here so a doomed import never pays the fetch (re-paid on every
                        // requeue); nothing importable falls through to the file's own duplicate cleanup, exactly as the canRecord check does.
                        const listedPairs = parsed.ok.map((rel) => [rel, parseSidecarRel(rel)]);
                        const listedParsed = listedPairs.map(([, f]) => f).filter(Boolean);
                        if (copyRefused) return skip(copyRefused);
                        if (!canRecord) {
                            const wouldImport = listedParsed.filter((f) => subLangInScope(f) && subBundleFits(f));
                            if (wouldImport.length) failMarkerHostile(wouldImport.length);
                        }
                        // Scope is likewise decided from the NAMES, before any transfer: an out-of-scope entry (only_languages, or a styled bundle an
                        // mp4-family target cannot carry) gets its subInScopeLogged skip line and is never downloaded. Unfiltered, it re-downloaded on
                        // EVERY pass - a sidecar that is never imported never leaves the list. Unparseable names still go through, so fetchListedSidecars
                        // keeps warning about them by name.
                        const inScope = new Set(listedParsed.filter(subInScopeLogged).map((f) => f.rel));
                        // A caption sidecar a held pass holds (ccHold) is not fetched, since the found filter would drop it; one the marker lists still is,
                        // for the carry-forward.
                        const held = new Set([...inScope].filter((rel) => ccHold && isCcSidecar(rel) && !importedSet.has(rel)));
                        listedRels = fetchListedSidecars(listedPairs.filter(([rel, f]) => (!f || inScope.has(rel)) && !held.has(rel)).map(([rel]) => rel),
                            importedSet);
                        // Names an earlier pass already embedded and removed are not a shortfall, so they count out of the total rather than as failures;
                        // the same goes for the out-of-scope names skipped above and the held ones, which never entered the fetch.
                        const skippedScope = listedParsed.length - inScope.size;
                        const spent = parsed.ok.filter((rel) => inScope.has(rel) && importedSet.has(rel) && !listedRels.includes(rel)).length;
                        const wanted = inScope.size - spent - held.size;
                        response.infoLog += `☑[method_unmapped=text_file] Read ${parsed.ok.length} filename${parsed.ok.length === 1 ? '' : 's'} from ${
                            subtitleListName}, fetched ${listedRels.length} of the ${wanted} still to import${
                            spent ? ` (${spent} already embedded and removed)` : ''}${held.size ? ` (${held.size} held for a later pass, see above)` : ''}${
                            skippedScope ? ` (${skippedScope} out of scope, skipped above)` : ''}\n`;
                    }
                }
                // The caption staging sidecar is the plugin's OWN intermediate, but on this route the user's list is the only discovery channel - and a list
                // seeded before embedded_cc was enabled, or written by hand, will never name it, while an existing list is never rewritten (seedSubtitleList).
                // So fetch it by name, on an answer this pass has already paid for: it was uploaded above, or ccPlan's probe found it in the library. Without
                // this the round trip stalls for good - uploaded, never fetched, never muxed, and awk_cc=imported, which the run needs to converge, never
                // written, while every later pass reports the sidecar is already there and does nothing. A name the list read here holds had its turn in the
                // listed fetch above, so it is not fetched twice; and a held pass fetches none the marker does not list, as the listed fetch holds them.
                const ccUnlisted = listedRels && ccStaged
                    ? ccStagedNames.filter((n) => !(listDl.ok && listNames.includes(n)) && (!ccHold || importedSet.has(n))) : [];
                if (ccUnlisted.length) listedRels = listedRels.concat(fetchListedSidecars(ccUnlisted, importedSet, true));
            }
        }

        // Every route says WHERE it read from, the two unmapped ones above included. The mapped route matters MOST: it is the only one that can end up
        // reading a node-local mirror while looking exactly like a healthy run - sidecars found there import, compare and delete perfectly well, against the
        // wrong copy of the library. It also says when the node type is UNKNOWN: that comes from otherArguments.configVars, which only the classic worker
        // supplies, so a caller passing less (the flow shim passes no configVars at all) leaves an unmapped node indistinguishable from a mapped one, and the
        // mapped assumption points every read and every delete at the mirror. Naming both the directory and the missing configuration turns that into one line.
        if (!isUnmappedNode) response.infoLog += `☑Reading sidecars from ${logPath(workLibDir())}${
            otherArguments?.configVars ? '' : ' (node type unknown - Tdarr passed no node configuration for this run)'}\n`;
        const scan = listedRels ? { rels: listedRels } : scanSidecarDirs();
        if (scan.err) failFile(`Cannot read the library directory to find sidecars: ${logPath(scan.err.message || scan.err)}`);
        // A caption sidecar this pass staged or uploaded that the scan does not hold (a fetch that failed) holds back the others (see ccHold). Behind a
        // removal no later pass stages one (ccPlan returns at it first), so on the text_file route a missing one the list does not name is never fetched
        // again, and video_clean would remove the captions with its text only in that hidden sidecar: the file stops instead, before anything is recorded.
        const ccMissing = ccStagedNames.filter((n) => !scan.rels.includes(n));
        if (ccMissing.length && listedRels && ccHas(CC_TOKENS.strip) && ccMissing.some((n) => !listNames.includes(n))) {
            response.infoLog += `☒[embedded_cc=enabled] ${ccMissing.join(', ')} could not be read back from the library and ${subtitleListName} does not name`
                + ` it, so no later pass would import it before video_clean removes the captions - delete ${ccMissing.join(', ')} and requeue to read the`
                + ' second field again (left there, it stops the requeue too), or set embedded_cc=disabled\n';
            ccOwedReadStop();
        }
        if (ccMissing.length && !ccHold) {
            ccHold = `☒[embedded_cc=enabled] Importing no caption sidecar on this pass: ${ccMissing.join(', ')} could not be read back from the library, and`
                + ' the caption sidecars go into the file only all together\n';
            response.infoLog += ccHold;
        }
        // Parse every scanned name once - the found-filter and the unparseable-name warning below read the same parse. The scope filter (with its skip lines)
        // is subInScopeLogged above; on the text_file route it already ran against the listed names, and re-testing the fetched survivors here passes silently.
        // A video beside this one whose name extends this video's (Movie.s3.mkv, Movie.Extended.mp4 beside Movie.mkv) owns the sidecars named after it, as
        // media servers read them: Movie.s3.en.srt is its English sidecar, not this video's stream 3, and Movie.Extended.en.srt is not this video's at all.
        // Such a name is passed over silently - imported here it was muxed into the wrong video and deleted from beside its own, and reported unrecognised
        // on every pass otherwise.
        // One that would also read as this video's own (Movie.fr.srt beside Movie.fr.mkv, Movie.s3.eng.srt beside Movie.s3.mkv) is named, with the video it
        // is left to. A listed route (text_file) needs none of this: its list is this video's own, and holds no video.
        const siblings = scan.rels.filter((rel) => !rel.includes('/') && SIBLING_VIDEO_RE.test(rel))
            .map((rel) => ({ video: rel, base: rel.slice(0, rel.lastIndexOf('.') + 1) }))
            .filter(({ base }) => base.length > videoBase.length + 1 && base.startsWith(`${videoBase}.`));
        const siblingNamed = (rel) => siblings.find(({ base }) => (ownSidecarBare(relBasename(rel)) || '').startsWith(base));
        for (const rel of scan.rels) {
            const sib = siblingNamed(rel);
            if (sib && parseSidecarRel(rel)) response.infoLog += `☑Leaving ${logSafe(rel)} to ${logSafe(sib.video)}, the video it is named after\n`;
        }
        const scanParsed = scan.rels.filter((rel) => !siblingNamed(rel)).map((rel) => [rel, parseSidecarRel(rel)]);
        // A held pass drops the caption sidecars, except one an earlier pass imported: the marker is written whole, so it must stay to be carried forward.
        // Both caption sidecars carry the video's index, so the field-2 one is put after the rest at that index, or 'CC3' would sort ahead of field 1's.
        const isCc2 = (f) => Number(!!ccName2 && (f.rel === ccName2 || f.rel === ccName2Bare));
        const found = scanParsed.map(([, f]) => f).filter(Boolean)
            .sort((a, b) => (a.index === b.index && isCc2(a) - isCc2(b)) || byOriginalPosition(a, b))
            .filter(subInScopeLogged)
            .filter((f) => !ccHold || !isCcSidecar(f.rel) || importedSet.has(f.rel));
        // A file that LOOKS like a subtitle but does not parse as a sidecar is almost always a hand-named one, and saying nothing about it turns a typo into
        // a long hunt for why "nothing happened". Only subtitle EXTENSIONS are named: the library folder holds plenty of unrelated files, and reporting
        // every one of them would be noise. This runs before the empty check, because a run that imports nothing is exactly when the user needs the reason.
        for (const [rel, relParsed] of scanParsed) {
            if (relParsed) continue;
            const relBase = relBasename(rel);
            const relExt = (relBase.match(SIDECAR_EXT_RE) || ['', ''])[1].toLowerCase();
            // A DOT-PREFIXED file is hidden from media servers, and an unparseable one is usually a file the user meant to leave alone: clean_and_remux's
            // remove_imagesubs=export writes ".<video>.s<index>.<lang>[.forced].mks" for VobSub/DVB and waits on an external OCR pass, so warning about it
            // every run, forever, would be noise. Our own bundles are dot-prefixed too, but they parse and never reach this line.
            // A hidden TEXT sidecar named after THIS video is the exception: that is the OCR coming back, it is importable now, so a name that still fails to
            // parse is a genuine mistake (a bad language token, a lost s<index>) and saying nothing would strand the work the user just did.
            const ownBare = ownSidecarBare(relBase);
            const hidden = ownBare !== null ? ownBare !== relBase : relBase.startsWith('.');
            if (hidden && !(IMPORT_EXTS.includes(relExt) && ownBare !== null)) continue;
            // Only a file named after THIS video is ours to report. A season folder holds every episode's sidecars, and each of those fails to parse here by
            // design (wrong video base), so naming them would print every other episode's subtitles as a warning on every run.
            if (ownBare === null) continue;
            if (NAMED_ONLY_EXTS.includes(relExt)) {
                response.infoLog += `☒Not importing ${logSafe(rel)} - .${relExt} subtitles cannot be imported as they are; convert it to .srt to import it\n`;
            } else if (IMPORT_EXTS.includes(relExt) || relExt === STYLED_BUNDLE.ext) {
                response.infoLog += `☒Not a recognised sidecar name, skipping: ${logSafe(rel)}\n`;
            }
        }
        // A directory, FIFO or dangling link at one of this video's sidecar names (scanSidecarDirs set it apart) is named, never imported.
        for (const rel of scan.irregular || []) {
            if (parseSidecarRel(rel)) response.infoLog += `☒Not importing ${logSafe(rel)} - it is not a regular file\n`;
        }
        // This pass never removes an embedded subtitle it was not asked to, and apart from ccPlan clearing an unfinished caption staging file and the spent
        // subtitle list, the only files it can unlink are sidecars whose content is provably already in the file - the redundant-only branch below, which has
        // nothing to mux and so never reaches post-processing. Every other deletion waits for the post-processing branch above, after acceptance.
        const embeddedSubs = streams.filter((s) => codecTypeOf(s) === 'subtitle');
        const hasFontAttachment = streams.some((s) => codecTypeOf(s) === 'attachment' && isFontAttachment(s));
        // Duplicates the file already carries, removed here as well as on extract - they are a property of the file, not of a workflow. Every output index
        // below counts SURVIVING subtitle streams (see retagArgs); the unfiltered list silently retags or lands tracks one slot off for every stream removed.
        // The lines saying so are printed once the pass is known to write, as on extract, so a skipped pass promises no removal.
        const dupes = dedupeEmbeddedSubs(embeddedSubs);
        const removedIndices = new Set(dupes.dropIdx);
        const keptSubs = embeddedSubs.filter((s) => !removedIndices.has(s.index));
        // The sha1 of every text track that will STILL be in the file after this pass, so the marker skip below can be decided on the same fact the dedup
        // further down decides on. embeddedTextHashes memoises its read, so the two share it however many times either asks.
        const survivingTextHashes = () => {
            const all = embeddedTextHashes(embeddedSubs);
            return all && new Map([...all].filter(([idx]) => !removedIndices.has(idx)));
        };

        // Nothing to import does not mean nothing to do: the file's OWN duplicate subtitle streams are still removed. Reaching the mux below requires a
        // sidecar, and this is the one route to it that has none - a library with no sidecars at all, or a round trip that has already finished and cleaned
        // up after itself, would otherwise never have its duplicates collapsed.
        if (!found.length) {
            // The caption read held back above (ccNoRead) is this pass's work, so the file is left untouched with the line that holds it back; where the
            // container holds it back (ccHostileLine) the file's own duplicates are still removed. A caption sidecar declined unread there (ccPlan.untrusted)
            // meets the same wall, so it is told the same remux.
            if (ccPlan.job && ccNoRead) {
                if (copyStop || copyRefused) return skip(copyStop || copyRefused);
                response.infoLog += ccHostileLine();
            } else if (ccPlan.untrusted && !canRecord && !(copyStop || copyRefused)) response.infoLog += ccHostileLine();
            // On a held pass (ccHold) the caption sidecars are there, only waiting, so the line speaks of the others.
            if (!removedIndices.size) {
                response.infoLog += dupes.log;
                return endImport(ccHold ? '☑No other subtitle sidecars to import on this pass\n' : '☑No subtitle sidecars found to import\n');
            }
            let dropOnly = ' -map 0';
            dropOnly += dropMaps(removedIndices);
            dropOnly += ' -c copy';
            dropOnly += retagArgs(dupes.retag, keptSubs);
            if (ccApiRead.length) dropOnly += ccTagArg(...ccApiRead);   // see endImport
            return commitWithExpected(dropOnly, streams.filter((x) => !removedIndices.has(x.index)), (x) => foldedView(dupes.retag, x), dupes.log);
        }

        // An import is only safe where the file can carry the record of it. The awk_sub_worker marker is the ONLY thing that tells a later
        // pass a sidecar is already in the file: the content test that also settles one is optional (deduplicate) and cannot speak for a
        // bundle or for a track the target mangled - mpegts, for one, accepts a text subtitle by writing it as an opaque data stream, which no
        // later probe can match back to the sidecar. So on a marker-hostile container one import becomes an unbounded one, adding another copy
        // of every sidecar on every pass until Tdarr happens to see two identical presets and errors the file anyway. Stopping HERE, past the
        // no-sidecars branch above, keeps the file's own duplicate-subtitle cleanup working and only ever fires when there is real import work
        // to refuse - and it stops rather than skips, because sidecars are sitting in the library for this video and processFile:false would
        // file that under success, leaving a silently un-imported library nobody has reason to look at. The text_file route reaches the same
        // refusal earlier, from the listed NAMES before the fetch (see there), so a doomed import there never pays the download.
        if (copyRefused) return skip(copyRefused);
        if (!canRecord) failMarkerHostile(found.length);
        response.infoLog += dupes.log;

        // Import is NON-DESTRUCTIVE: every recognized sidecar not already handled by our own prior pass (marker) is muxed in. A sidecar is never suppressed
        // just because an embedded sub shares its lang|title|disposition - metadata can't prove same content, and dropping a distinct track is data loss,
        // whereas a redundant duplicate is not (genuine duplication collapses by CONTENT - deduplicate, below). The marker suppresses a re-import only while
        // the file STILL CARRIES that subtitle: the metadata match here plus the group's own text further down (the marker is not cleared by anything but an
        // extract, so it cannot be trusted alone - see metadataMatchesEmbedded). Either way the decision is logged - "nothing happened" and "nothing needed
        // to happen" look identical from outside. Each sidecar muxes as -i "${workLibDir()}/${rel}": a " or control char in that real path would close the
        // quote and inject ffmpeg args (pathIsPresetSafe), and unlike a name we generate it must match the file byte-for-byte, so it can't be sanitised -
        // skip it, never break out. A bundle is confirmed by the subtitle inside it whenever that can be read out (bundleContent) - its name cannot spell
        // the title the subtitle carries in, nor vouch for fonts it never had - and by the name otherwise, as every loose sidecar's metadata half is.
        const bundleConfirmed = (f) => {
            const surviving = survivingTextHashes();
            const inFile = surviving ? bundleInFile(f, surviving.values()) : null;
            return inFile === null ? metadataMatchesEmbedded(f, embeddedSubs, hasFontAttachment, isMp4) : inFile;
        };
        // The track the import writes for each sidecar of a merged group (merged, below): the group's entry, whose title can be another member's ('English'
        // goes in as 'English SDH'). The marker's metadata match holds such a sidecar to that track, so a merged group settles as a single sidecar does; any
        // other sidecar - one of an apart group, a bundle - is held to its own name. So is one of a merged group split across the tracks already holding its
        // text (splitByTrack), from the track pick on: the marker skip (settled) runs before the split and still reads the group's title.
        const writtenAs = new Map();
        // A sidecar whose text still hashes to the one the marker recorded for it - imported here, unchanged since.
        const unchangedSinceImport = (m) => sameAsRecorded(m, markerSha.get(m.rel));
        // Such a sidecar whose text a surviving track holds is settled whatever the track's tags now read: clean_and_remux may rewrite exactly what a name
        // carries (tag_title, language_fill, cleanStreamTitle), and judged by its tags alone the import retagged it back, the two plugins taking turns on
        // every cycle (measured). The metadata match decides any other: an edit, a bundle, an entry with no hash.
        const alreadyEmbedded = (f) => importedSet.has(f.rel) && (f.bundle ? bundleConfirmed(f)
            : (unchangedSinceImport(f) && !!survivingTextHashes() && !!sidecarMatch(f, isMp4, survivingTextHashes().values()))
                || metadataMatchesEmbedded(writtenAs.get(f.rel) || f, embeddedSubs, hasFontAttachment, isMp4));
        // The marker entries a write records, each with the hash of the text it went in with. One this pass imports or finds in the file as it is (`fresh`)
        // takes its text's hash now, else the one its earlier entry held. One carried forward keeps its earlier entry's: re-hashed, a sidecar re-timed since
        // its import would read as unchanged since, and post-processing would delete it as a copy a CodecDelay moved (shiftedConfirms). With none recorded
        // it takes its text's hash now only where the file holds that text as it is - a bundle, whose subtitle no shift is matched on, always.
        const markerFor = (rels, fresh) => rels.map((rel) => {
            const f = found.find((x) => x.rel === rel);
            const now = (f && sidecarContent(f)?.sha1) || null;
            if (fresh.includes(rel)) return { rel, sha: now || markerSha.get(rel) || null };
            const held = !!now && (f.bundle || (!!survivingTextHashes()?.size && !!sidecarMatch(f, isMp4, survivingTextHashes().values())));
            return { rel, sha: markerSha.get(rel) || (held ? now : null) };
        });
        // A sidecar written with remove_source=false left the track it came from IN the file, so importing it adds a SECOND copy of that subtitle.
        // That is not a mistake to correct - it is the point of an edit round trip, where the sidecar on disk is deliberately no longer what was extracted -
        // so an edit goes in, said so, unless its cues are the track's first ones by times and texts and it ends early, which is what an extract cut short
        // leaves and an edit that only cut the end cannot be told from (held back below, by the extract's own 'short'). The name carries the source stream
        // index, and finding that stream still present, still matching, is real provenance rather than a metadata guess, matched through metaMatchesStream.
        const stillEmbedded = (m) => m.index !== null && embeddedSubs.some((s) => s.index === m.index && metaMatchesStream(s, m, isMp4));
        // Only the unsafe-name check filters INDIVIDUAL sidecars here. The marker skip deliberately waits until they have been grouped by content, because
        // it is a per-file test on a metadata match and would otherwise split an identical-text group: with two copies of one subtitle under different names,
        // whichever the marker happens to confirm drops out, leaving the OTHER to speak for the group - and which one that is flips every pass, so a retune
        // ping-pongs between their two titles forever. Grouping first gives the group one identity no matter which member is confirmed, and the retune then
        // finds the track already matching and does nothing. See the group-level skip below.
        const candidates = found.filter((f) => {
            if (pathIsPresetSafe(libPathOf(f.rel))) return true;
            response.infoLog += `☒Skipping sidecar with an unsafe filename (a quote, control char or <io>), cannot import safely: ${logSafe(f.rel)}\n`;
            return false;
        });

        // Group candidates by identical text - the sha1 of their normalised cues, in the format ffmpeg reads (sidecarKind), so a 0-byte bundle and a 0-byte
        // .vtt are two (disabled => every file is its own group). A file whose bytes cannot be read - gone since the readdir, or too large to be a subtitle
        // at all - gets a unique key, so it is imported on its own, never silently dropped or merged.
        const contentKey = (f) => { const c = sidecarContent(f); return c?.sha1 ? `${c.kind}:${c.sha1}` : `unreadable:${f.rel}`; };
        const groups = []; const groupHash = new Map();
        if (!dedupeSidecars) { for (const f of candidates) groups.push([f]); }
        else {
            const byHash = new Map();
            for (const f of candidates) {
                const h = contentKey(f); let g = byHash.get(h);
                if (!g) { g = []; byHash.set(h, g); groups.push(g); groupHash.set(g, h); }
                g.push(f);
            }
        }

        // A group imports as one track (an apart group, below, as one per sidecar): union the members' disposition tokens (identical-text plain + SDH ->
        // SDH), and take the first non-"und" language. The physical file muxed is the member with the most-specific dispositions (deterministic tie-break by
        // name); its metadata is overridden by the merged values, so which identical copy we pick doesn't matter.
        const srcOf = (g) => g.slice().sort((a, b) => b.dispTokens.length - a.dispTokens.length || (a.name < b.name ? -1 : 1))[0];
        let merged = groups.map((g) => {
            const dispTokens = [...new Set(g.flatMap((m) => m.dispTokens))];
            const extraTokens = [...new Set(g.flatMap((m) => m.extraTokens || []))];   // unioned with the roles, so a merged group keeps every member's flags
            const lang = (g.find((m) => m.lang && m.lang !== 'und') || g[0]).lang;
            // The title is the first member's, in the group's order, with which the track as the next pass reads it (sidecarToStream: on an mp4-family
            // target beside the handler written with it) gives every role the members' titles give (rolesIn) - dedupeEmbeddedSubs' rule for its
            // keeper, so 'English' with 'English SDH' imports as 'English SDH'; a role a name's flag token gives is in the unioned flags. With no such
            // title the group is apart: its sidecars go in as one track each (below). Where its text is already in the file, either kind speaks member
            // by member for the track each names (splitByTrack). On an mp4-family target the handler written is the title itself, so a pair whose roles
            // need the two to differ ('English SDH' + 'English Forced') is apart, and deduplicate=enabled_checkmedia folds it on the next pass, whose
            // fold keeps the keeper's handler beside the new title - one extra lossless remux, accepted.
            const readsAs = (t) => rolesIn(roleFieldsLower(sidecarToStream({ ...g[0], title: t }, isMp4)));
            const roles = new Set(g.flatMap((m) => readsAs(m.title)));
            const titles = g.map((m) => m.title).filter(Boolean);
            const title = (titles.length ? titles : ['']).find((t) => { const got = readsAs(t); return [...roles].every((r) => got.includes(r)); });
            const src = srcOf(g);
            const entry = {
                members: g, name: src.name, rel: src.rel, ext: src.ext, bundle: src.bundle, lang, title: title ?? titles[0],
                apart: title === undefined, dispTokens, extraTokens, disp: [...new Set(dispTokens.concat(extraTokens).map(dispFfOf).filter(Boolean))],
            };
            if (!entry.apart) for (const m of g) writtenAs.set(m.rel, entry);
            return entry;
        });

        // The CONTENT half of the same rule (the marker is not cleared by anything but an extract - see metadataMatchesEmbedded). Specific to THIS site:
        // a sidecar the user EDITED keeps its name, so metadata still matches while the text no longer does - a group is settled only once its own bytes
        // are one of the surviving tracks, or that edit would be skipped as "already embedded". A bundle, already judged by the subtitle inside it
        // (bundleConfirmed), and a probe that could not run defer to the marker. Group-level by construction: every member's text is identical. A sidecar
        // with no CUES can never be confirmed by content - importing it produces a track that decodes to nothing and gets no hash, so the marker skip could
        // never fire and the same empty subtitle would be muxed in again every cycle, one more dead track each time; the marker's metadata match decides
        // there too. An unreadable or oversized sidecar answers false and takes the ordinary content route, which imports - the recoverable direction.
        const groupHasNoCues = (f) => sidecarContent(f)?.noCues === true;
        // The counterpart of contentConfirms above, and DELIBERATELY the opposite polarity - hence the different verb. contentConfirms guards an UNLINK, so
        // "cannot prove it" must mean "do not delete on content grounds" and it fails CLOSED. This one guards a SKIP, so "cannot prove it" must mean "defer to
        // the marker", which alreadyEmbedded has already confirmed against the live streams - it fails OPEN. A bundle answers true here because alreadyEmbedded
        // has already decided it on the subtitle inside it (bundleConfirmed), or on its name when that cannot be read out; returning false would re-import an
        // already-imported styled bundle as a duplicate on every pass. The name says which way it fails; do not "fix" it to match its sibling.
        const contentAllowsSkip = (f) => {
            if (f.bundle || groupHasNoCues(f)) return true;
            const surviving = survivingTextHashes();
            if (!surviving) return true;       // the probe could not run, so nothing is proven either way and the marker's metadata match decides
            if (!surviving.size) return false; // the probe RAN and no surviving track holds text, so this sidecar is demonstrably not in the file - import it
            return !!sidecarMatch(f, isMp4, surviving.values());
        };
        // A bundle that settles against a track holding its subtitle at its own times can also have a copy beside it that an earlier sub_worker version
        // imported early (earlyImportOf): its extract with remove_source=false kept the original, and its import added a second copy, every cue the
        // bundle's start early. The settle stands, and the line names that copy, which nothing reads again once the bundle is deleted.
        const earlyTwinLine = (f) => {
            const surviving = survivingTextHashes(); const early = surviving && earlyImportOf(f, [...surviving.keys()]);
            if (!early) return '';
            return `☒${streamTag(early.index)} ${logSafe(f.rel)} was also imported ${earlyWords(early)} early by an earlier sub_worker version: this`
                + ` track holds its subtitle with every cue ${earlyWords(early)} before the bundle's, beside the track holding it at its own times - delete`
                + ' this track from the file\n';
        };
        // The marker skip, now that a group has ONE identity. A group is done only when EVERY member is confirmed embedded (a merged group's by the one
        // track written for it, writtenAs) AND the group's text is really there: a partly-confirmed group still has something to say (its merged title or
        // flags may not be on the track yet), and processing it is harmless because its content is then found already embedded below. The test runs on a
        // GROUP, never on a bare file - see the candidates filter above for why.
        const settled = new Set(merged.filter((f) => f.members.every(alreadyEmbedded) && contentAllowsSkip(f)));
        for (const f of settled) {
            const names = f.members.length > 1 ? `${f.members.length} copies of it (${f.members.map((m) => m.rel).join(', ')})` : f.rel;
            response.infoLog += `☑Skipping ${names} - already embedded by an earlier pass\n`;
            if (f.bundle) response.infoLog += earlyTwinLine(f);
        }
        merged = merged.filter((f) => !settled.has(f));

        // Dedup does not stop at sidecar-vs-sidecar. A sidecar whose TEXT is already one of the embedded tracks is just as much a duplicate, and muxing it
        // leaves the file carrying the same subtitle twice - the state remove_source=false sets up, since the track stayed behind and the sidecar was
        // written from it. No metadata test can see this (see embeddedTextHashes), so the content decides - the same surviving-track hashes the marker skip
        // above reads, from the same read. The sidecar still counts as consumed: its content is demonstrably in the file, and preserving the
        // information is the test, not which container it ends up living in. A styled bundle is held to the subtitle read out of it (holdingOf).
        const embeddedHashes = (dedupeSidecars && merged.length) ? survivingTextHashes() : new Map();
        // Whether track s carries member m's title, as m's name gives it or cut to fit the name (titleCutFrom).
        const carries = (s, m) => !!s && !!nameTextOf(m.title) && (titleAgrees(s, m.title) || titleCutFrom(s, m));
        // What the names that speak for track cur (`said`, below) ask of it under method_import_metadata=sidecar: the title, language and flags they want,
        // and `same` when the track already has them, so no retune is due. `title`: the group's, the one a merged group's import writes.
        const retuneFor = (cur, said, title, asMkv = false) => {
            // A name with no title token is no opinion on the title, as its 'und' is none on the language (below): read as an instruction it would erase
            // the title clean_and_remux's tag_title gives the track, and the two plugins would re-title it on every cycle - different presets, so Tdarr's
            // repeat guard never stops them. A name can set or change a title, never erase one, and a title cut to fit the name is none either
            // (titleCutFrom). The name here is whichever speaking title the track carries, else the one the import writes (a merged group's covering
            // title), else the first: the file named that track itself, and holding a plain 'English' track to an 'English' + 'English SDH' group's
            // 'English SDH' would rename it.
            const titled = said.filter((m) => nameTextOf(m.title));
            const lead = titled.find((m) => carries(cur, m)) || titled.find((m) => m.title === title) || titled[0];
            const mp4 = isMp4 && !asMkv;
            const wantTitle = mp4 || !lead || (!!cur && titleCutFrom(cur, lead)) ? null : lead.title;
            // A role the track gives through a field a sidecar cannot hold - a handler, a description, a TITLE tag beside its one name - is the one the
            // name's token stands for (handlerOnlyDisp), so it counts as the track's: compared with its flags alone, an extract -> import round trip of a
            // DESCRIPTION-only commentary disagreed on every pass.
            const curDisp = new Set(activeDispositions(cur));
            if (cur) for (const d of DISPOSITIONS) if (handlerOnlyDisp(d, cur, lead?.title || '')) curDisp.add(d.ff);
            // `default` is muxer-managed rather than a role, so no sidecar name can carry it (see DISPOSITIONS) and a name's flags never hold it. The
            // track's own flag joins the wanted set instead, which both cancels it out of the comparison and stops the whole-set write below from
            // stripping it. Without that a default-flagged track never matches its sidecar: one wasted retune remux under 'sidecar', a disagreement line
            // under 'embedded' on every pass that leaves the sidecar in place, and on mkv the flag silently gone. Same rule as dedupeEmbeddedSubs, which
            // keeps its own keeper's default for the same reason. So is a flag the track has whose role the title it keeps gives: extract writes no token
            // for a role a title gives (dispTokensOf), and clean_and_remux's tag_disposition makes that flag from the title, so judged by the name's tokens
            // the two plugins took it off and put it back on every cycle (measured). A name can set a flag, never erase one its kept title gives.
            const nameDisp = [...new Set(said.flatMap((m) => tokensOf(m).map(dispFfOf)).filter(Boolean))];
            const wantDisp = new Set(nameDisp);
            if (cur?.disposition?.default === 1) wantDisp.add('default');
            for (const d of cur ? DISPOSITIONS.filter((x) => titleGives(wantTitle ?? mediaTitleFor(cur), x)) : []) {
                d.flags.filter((fl) => cur.disposition?.[fl] === 1).forEach((fl) => wantDisp.add(fl));
            }
            // So is a flag the track has that an mp4-family file stores as one with a wanted flag (MP4_PAIRED_FLAGS): compared raw, an mp4 SDH track's
            // hearing_impaired + captions never matched its .sdh name, so every round trip was retagged or said to disagree, and a group whose other name
            // stays out of the marker was retagged identically on every pass, which Tdarr errors (measured on 7.1.4).
            for (const pair of cur && mp4 ? MP4_PAIRED_FLAGS : []) {
                if (pair.some((fl) => wantDisp.has(fl))) pair.filter((fl) => cur.disposition?.[fl] === 1).forEach((fl) => wantDisp.add(fl));
            }
            // A name's 'und' is no opinion either: it only says the track had no language tag when extract named the sidecar. Read as an instruction it
            // took back the language clean_and_remux's language_fill had since given the track, and the two plugins re-tagged it back and forth on every
            // cycle - different presets, so Tdarr's repeat guard never stopped it. A name can set or change a real language, never erase one; zxx and mul
            // stay instructions, since a user renames to those on purpose.
            const sayLang = (said.find((m) => langKey(m.lang || 'und') !== 'und') || said[0]).lang;
            const nameLang = langKey(sayLang || 'und') === 'und' ? '' : sayLang;
            const wantLang = nameLang || resolveLang(cur) || 'und';
            // `role`: the track already has the language and flags the names ask for, whatever its title (embeddedAt's role tier).
            const role = langAgrees(resolveLang(cur), wantLang) && sameDispositions(curDisp, wantDisp);
            const same = (wantTitle === null || (!!cur && titleAgrees(cur, wantTitle))) && role;
            return { wantTitle, nameDisp, wantDisp, nameLang, wantLang, same, role };
        };
        // What the names `said` write on track `to` once they speak for it: a title, the roles it gains by a flag or by the title it writes (an 'English
        // SDH' title alone, and remove_sub_sdh=all took the track), the roles it loses, and `same` where it writes nothing (in the mp4 family no title is
        // written, so there an 'English SDH' name writes nothing on a plain track; `asMkv` reads it as once the file is moved to Matroska).
        const retagOf = (to, said, title, asMkv = false) => {
            const r = retuneFor(to, said, title, asMkv); const had = new Set(activeDispositions(to));
            const named = r.wantTitle !== null && !titleAgrees(to, r.wantTitle) ? r.wantTitle : null;
            return { title: named, same: r.same,
                gained: [...new Set([...flagRoles([...r.wantDisp].filter((fl) => !had.has(fl))),
                    ...DISPOSITIONS.filter((d) => named && titleGives(named, d) && !ROLE_SHOWN[d.token](to)).map((d) => d.token)])],
                lost: flagRoles([...had].filter((fl) => !r.wantDisp.has(fl))) };
        };
        // The name extract gives the track at source index idx now, null where no text track is.
        const currentName = (idx) => { const s = keptSubs.find((x) => x.index === idx); return s && isTextSub(s) ? sidecarBasename(s, false) : null; };
        // The tracks holding group f's text, null where none can be told; a null map means the probe could not run (see embeddedTextHashes). f.matchedBy
        // records which identity matched (sidecarMatch), so the deletion below can keep a sidecar the import stripped. A styled bundle's is the subtitle
        // read out of it at the times it stores (bundleContent), a 'text' match - and only while the file also holds every font it carries
        // (bundleFontsInFile): extracted with remove_source=true, a bundle is the only copy of them, and one whose fonts the file lacks goes in as before.
        const holdingOf = (f) => {
            if (!embeddedHashes || !embeddedHashes.size || !groupHash.has(f.members)) return null;
            if (f.bundle) {
                const sha = bundleContent(f)?.sha1;
                if (!sha || !bundleInFile(f, embeddedHashes.values()) || !bundleFontsInFile(f)) return null;
                f.matchedBy = 'text';
                return keptSubs.filter((s) => embeddedHashes.get(s.index) === sha);
            }
            f.matchedBy = sidecarMatch(f, isMp4, embeddedHashes.values());
            if (!f.matchedBy) return null;
            const h = f.matchedBy === 'text' ? sidecarContent(f)?.sha1 : sidecarRoundTripHash(f, isMp4);
            return keptSubs.filter((s) => embeddedHashes.get(s.index) === h);
        };
        // Of those tracks, the one members `by` name, by the first test one passes - of several, the one at a member's own name index, else the first: one
        // that already has a member's whole name (retuneFor's same - a pick that changes nothing); one that has a member's language and flags, whatever its
        // title (retuneFor's role); one whose language and title a TITLED name gives (metaMatchesStream, the title compared on the mp4 family too, where
        // the handler carries it - this only chooses among tracks holding the text; a name with no title says nothing of one, so it never picks an untitled
        // twin); then any. The first holder alone gave an 'English Forced' sidecar its byte-identical 'English SDH' twin, and a retune took that track's
        // title and SDH flag. The title before the role gave an SDH track's 'English' sidecar, the track retitled 'English SDH' since (tag_title), to its
        // plain 'English' twin, which took the SDH flag; after a reorder, a sidecar whose title neither twin carries took its stale index, now the twin. A
        // sidecar renamed to read as its twin - its whole name, or its language and flags under a title that gives none of them ('Alt' renamed from
        // '.forced' to plain beside a plain 'Main') - is read as the twin's: the first changes nothing, the second retitles the twin.
        // A name giving the sdh role, by its token or by its title alone ('English SDH', as extract names a track only its title marks), agrees in the role
        // tier only with a track showing that role, by a flag or a title, as remove_sub_sdh reads it (isSdh): read by its flags alone, the title-only name
        // agreed with the plain twin moved into its index, never moved, retitled that twin 'English SDH', and remove_sub_sdh=all took it too; picked by its
        // stale index after both twins were retitled and reordered, it retitled the plain twin so (measured).
        const sdhName = (m) => nameRoles(m).includes('sdh');
        const roleAgrees = (s, m) => retuneFor(s, [m], m.title).role && (!sdhName(m) || isSdh(s));
        const embeddedAt = (f, by = f.members) => {
            const holding = holdingOf(f);
            if (!holding) return null;
            const pick = (list) => list.find((s) => by.some((m) => m.index === s.index)) || list[0];
            const agreeing = (test) => pick(holding.filter((s) => by.some((m) => test(s, m))));
            return (agreeing((s, m) => retuneFor(s, [m], m.title).same) || agreeing(roleAgrees)
                || pick(holding.filter((s) => by.some((m) => nameTextOf(m.title) && metaMatchesStream(s, m, false)))) || pick(holding))?.index ?? null;
        };
        // Where a group's text is already in the file, each member speaks for the track it names, as an apart group goes in as one track per member
        // (toMux, below): members naming different tracks are split into one entry per track (embeddedAt set). A merged group split so is no longer one
        // track written under one title, so each member is held to its own name (writtenAs). A member at the index whose current name another member holds
        // is an earlier name of that track and goes where that one goes, so it still says nothing (voice): routed by its own title it spoke for the twin
        // that title names. One entry for the group spoke for one track with every member's flags: under method_import_metadata=sidecar a plain 'English'
        // track took the SDH flag of its same-text 'English' SDH twin's sidecar. Members all naming one track take that track: picked by all of them at
        // once, one name's own index won among the tracks any of them agreed with (a title-less name agrees with every title), and the twin was retitled.
        // A member whose own index holds none of the text and whose language and flags no holder has - its track removed since - says nothing for a track
        // another member names, as an earlier name says nothing (unheard): speaking, an SDH name whose track clean_and_remux's remove_sub_sdh=all took
        // flagged the plain twin SDH, the same filter took that one too, and the file kept no subtitle of the text. A name with no index (a server's
        // Movie.eng.srt) has no index holding the text either (what that leaves silent: sdhName). A removal moves every later twin up an index, so a member
        // whose own index holds a track that has a flag its name does not give, and that a moved member does name, has moved too (an SDH track ahead of its
        // twins, as releases often have it and stream_ordering's subtitle_first=sdh_tagged writes it; a twin whose title gives its role counts by the flags,
        // not the title): read by its index alone, the SDH name spoke for the twin moved into it. A moved member is left only while no holder has its language
        // and flags, so the twins that moved keep their voice, each on the track that has its flags. A left member alone on a track is moved onto a moved
        // twin's (folded): the SDH twin between two plain ones, or a stream ahead removed too, left it alone there, speaking. A reorder that leaves each
        // member's index holding its text moves no member; one that puts a track of other text at a member's index reads as a removal would, since the index
        // alone cannot tell the two apart, so there a twin renamed to a role no track has waits behind the Not retagging line. Alone a left name speaks, as an
        // earlier name alone does. While one stays silent, every other sidecar of its text stays too (heldBack and `shows`, below): each index is the evidence
        // of the move, and deleting one let the SDH name read as a twin's own again (measured: the plain twin flagged SDH, then removed).
        // `aimedAt`: the track a silenced name's own pick names (embeddedAt), before a fold moves it, so where it speaks once the names silencing it go.
        const unheard = new Set(); const shows = new Map(); const aimedAt = new Map();
        const splitByTrack = (f) => {
            const at = new Map(f.members.map((m) => [m, embeddedAt(f, [m])]));
            for (const m of f.members) {
                const current = f.members.find((x) => x.index !== null && x.index === m.index && x.name === currentName(x.index));
                if (current) at.set(m, at.get(current));
            }
            const holding = holdingOf(f) || [];
            // Agrees and has no role flag the name does not give, so a role the track's title gives does not hide a different twin.
            const strictly = (s, m) => !!s && roleAgrees(s, m) && DISPOSITIONS.every((d) => !d.flags.some((fl) => s.disposition?.[fl] === 1)
                || nameRoles(m).includes(d.token));
            const own = (m) => holding.find((s) => s.index === m.index);
            const gone = (m) => !own(m);
            // The members a set of gone ones moves: each whose own index holds a track that does not strictly agree with it and that a moved one names.
            const movedFrom = (seed, members = f.members) => {
                const set = new Set(seed);
                for (let grew = true; grew;) {
                    grew = false;
                    for (const m of members) {
                        if (set.has(m) || !own(m) || strictly(own(m), m) || ![...set].some((x) => roleAgrees(own(m), x))) continue;
                        set.add(m); grew = true;
                    }
                }
                return set;
            };
            // A name with no index tells no removal from a rename beside it, so a move it alone shows leaves silent only a name giving the sdh role, the
            // one remove_sub_sdh takes a track by: read as a move, a .forced or language rename beside a server's Movie.eng.srt, and an index-less .forced
            // name itself, waited behind the Not retagging line, while an .sdh one there reads as a removed SDH track's name. What moves is not narrowed:
            // gated there, the move stopped at the plain twin whose index now holds the forced one, and the SDH name behind it spoke (measured: the
            // plain twin flagged SDH, then removed by remove_sub_sdh=all). `moved` is every move, which the re-map, the fold and the shows read.
            const moved = movedFrom(f.members.filter(gone));
            const movedIdx = movedFrom(f.members.filter((m) => gone(m) && m.index !== null));
            const left = (m) => (sdhName(m) ? moved : movedIdx).has(m) && !holding.some((s) => roleAgrees(s, m));
            // Of the holders that strictly agree, the one embeddedAt picked by its title: the first alone gave a plain 'English' name a same-text twin
            // titled 'English Alt' whose own sidecar was gone, and retitled it.
            for (const m of moved) {
                const homes = own(m) && !strictly(own(m), m) ? holding.filter((s) => s.index !== m.index && strictly(s, m)) : [];
                const home = homes.find((s) => s.index === at.get(m)) || homes[0];
                if (home) at.set(m, home.index);
            }
            const byTrack = new Map();
            for (const m of f.members) byTrack.set(at.get(m), [...(byTrack.get(at.get(m)) || []), m]);
            const voiced = f.members.filter((m) => !left(m));
            const fold = voiced.length ? at.get(voiced.find((m) => moved.has(m)) || voiced[0]) : null;
            for (const [idx, members] of [...byTrack]) {
                if (fold === null || idx === null || idx === fold || members.some((m) => !left(m))) continue;
                byTrack.delete(idx); byTrack.set(fold, [...(byTrack.get(fold) || []), ...members]);
            }
            for (const [idx, members] of byTrack) {
                if (idx !== null && members.some((m) => !left(m))) members.filter(left).forEach((m) => { unheard.add(m); aimedAt.set(m, at.get(m)); });
            }
            const silenced = f.members.filter((m) => unheard.has(m));
            // The silenced names that would speak once the sidecars `drop` are deleted: the move recomputed without them, a name still left staying silent
            // while any other name of the text speaks (the fold puts it on that one's track). Read off the silenced names alone, a remedy named a retag the
            // fold kept from coming: deleting a plain twin's sidecar beside a removed last twin's 'English CC' name, the forced twin's sidecar still there,
            // retagged nothing (measured).
            const freedBy = (drop) => {
                const ms = f.members.filter((m) => !drop.includes(m));
                const mv = movedFrom(ms.filter(gone), ms); const mvi = movedFrom(ms.filter((m) => gone(m) && m.index !== null), ms);
                const leftW = (m) => (sdhName(m) ? mv : mvi).has(m) && !holding.some((s) => roleAgrees(s, m));
                const voicedW = ms.some((m) => !leftW(m));
                return new Set(ms.filter((m) => unheard.has(m) && (!leftW(m) || !voicedW)));
            };
            // The track member m names, where no other name of the text gives its flags: once the twins the names m's deletion frees retag are removed,
            // it moves up into their place, and while a silenced name stays silent the import's marker leaves the text unlisted, so the next pass weighs
            // it again and the same names retag it too (measured: beside two removed SDH tracks the forced twin went after the plain one; beside one, the
            // marker then listed every name and the forced twin stayed).
            const homeOf = (m) => {
                const t = holding.find((s) => s.index === at.get(m));
                return t && !f.members.some((x) => x !== m && strictly(t, x)) ? t.index : null;
            };
            if (silenced.length) {
                for (const m of f.members) if (!unheard.has(m)) shows.set(m, { silenced, moved: moved.has(m), freed: () => freedBy([m]), home: homeOf(m) });
            }
            f.freedBy = freedBy;
            if (byTrack.size < 2) {
                const [only] = byTrack.keys();
                if (only !== null) f.embeddedAt = only;
                return [f];
            }
            for (const m of f.members) writtenAs.delete(m.rel);
            return [...byTrack].map(([idx, members]) => ({ ...f, members, name: srcOf(members).name, rel: srcOf(members).rel, embeddedAt: idx }));
        };
        // On a miss, the same tracks holding the sidecar with every cue moved by one small shift (shiftedTrack) - what a container conversion leaves of a
        // sidecar extracted with remove_source=false, what 8.1.2 reads of one 7.1.4 imported or extracted beside a CodecDelay, and what a user's re-time of
        // 0.1 s or less leaves. It is not imported. It counts as one the file holds as it is - in alreadyInFile, which this pass's deletions and the marker's
        // consumed entries come from - only where the match can be nothing but the delay's (delayTaken), as post-processing takes it: every member listed by
        // the marker and unchanged since its import, and the shift the file's own audio delay (delayMoved). Any other stays out of alreadyInFile, and its line
        // says it stays on disk, since neither pass deletes it. A shift of 0 ms moves nothing.
        const shiftedAt = (f) => (f.bundle || !embeddedHashes || !embeddedHashes.size || !groupHash.has(f.members) ? null
            : shiftedTrack(f, isMp4, embeddedHashes));
        const delayTaken = (f) => f.members.every(unchangedSinceImport) && delayMoved(f, f.shift, streams, isMp4);
        // A track already in the file needs no mux, so the only open question is its METADATA - and unlike a new track it has metadata of its own to
        // disagree with. method_import_metadata decides who wins: 'embedded' keeps the track's tags and reports the difference (a sidecar name is frozen
        // when written, so an old one carries no token for a flag that did not exist yet, and applying it would STRIP that flag); 'sidecar' makes the
        // filename authoritative - renaming a sidecar retunes the track, dispositions included, written as an explicit 0 when the name carries none.
        // Comparison, write and log all leave an mp4-family track's title alone (see metaMatchesStream): the retune sets language and flags there, and the
        // shared name carry restates the track's own title and handler on the same remux. retunes records each retune as a fold record (its SOURCE index and
        // what it writes), so the embedded-dedup fold below leaves that track alone - ffmpeg takes the LAST -metadata/-disposition for a slot, so the fold,
        // appended last, would silently overwrite a retune the log already announced as done - and Expected results show the track as retuned (foldedView).
        // The tracks holding a group's text: the one it was found at and every surviving track whose text hash is its - as post-processing reads them - not
        // only embeddedAt's (measured: a plain track ahead of a same-text SDH one kept a .sdh sidecar forever, its role said to live only in the name).
        const holdersOf = (f) => {
            const held = f.bundle ? bundleContent(f)?.sha1 : f.matchedBy === 'text' ? sidecarContent(f)?.sha1 : sidecarRoundTripHash(f, isMp4);
            return keptSubs.filter((s) => s.index === f.embeddedAt || (!!held && embeddedHashes.get(s.index) === held));
        };
        // Whether a merged group's covering title, the one the import writes for every member (writtenAs), holds member title t: its words and every role it
        // gives. One it does not hold ('Director Cut' beside 'English') is the member's own.
        const covers = (cover, t) => nameTextOf(cover).toLowerCase().includes(nameTextOf(t).toLowerCase())
            && DISPOSITIONS.every((d) => !titleGives(t, d) || titleGives(cover, d));
        // What member m's own name gives that no track holding its text shows and this pass does not write: any member's under method_import_metadata=embedded,
        // under 'sidecar' one that does not speak for the track (said). `roles`: those the output could store; `title` and `lang`: the ones no holder carries
        // (a title outside the mp4 family, whose track names are not compared; a merged member's carried by a covering title that holds it, a cut by the
        // title it was cut from). Such a name is the only record of it, so it stays out of the marker - which the content settle trusts as the import's own
        // word: listed, a name that disagreed was settled for good and never applied, whatever the settings later said - and with remove_source=true it stays
        // on disk, said, until it is renamed or deleted (deleted, a user's 'English Forced' beside an 'English SDH' track lived on only in that run's log).
        const unapplied = (f, m, holders) => {
            if (metadataMode !== 'embedded' && f.said.includes(m)) return { roles: [], title: '', lang: '' };
            const stored = storedTokens(nameRoles(m)); const w = writtenAs.get(m.rel);
            const carried = (s) => titleAgrees(s, m.title) || titleCutFrom(s, m) || (!!w && covers(w.title, m.title) && titleAgrees(s, w.title));
            return {
                roles: rolesUnshown(m, holders).filter((t) => stored.includes(t)),
                title: !isMp4 && nameTextOf(m.title) && !holders.some(carried) ? m.title : '',
                lang: langKey(m.lang || 'und') !== 'und' && !holders.some((s) => langAgrees(resolveLang(s), m.lang)) ? m.lang : '',
            };
        };
        const isUnapplied = (u) => u.roles.length > 0 || !!u.title || !!u.lang;
        const alreadyInFile = []; const toMux = []; let retuneMeta = ''; const retunes = [];
        const retuned = new Map();   // each retuned track's one tag set by source index: its args, the title it writes and the sidecars it is from
        for (const f of merged.flatMap((g) => splitByTrack(g))) {
            let at = f.embeddedAt ?? embeddedAt(f);
            // A sidecar found with its timing moved (shiftedAt) is that track here too, so its name's metadata is weighed below like any other.
            const moved = at === null ? shiftedAt(f) : null;
            if (moved) { at = moved.index; Object.assign(f, { matchedBy: moved.how, shift: moved.shift }); }
            if (at === null) { toMux.push(f); continue; }
            f.embeddedAt = at;
            const taken = !f.shift || delayTaken(f);
            if (taken) alreadyInFile.push(f);
            const cur = keptSubs.find((s) => s.index === at);
            // The members that speak for the track (said); one unheard (splitByTrack) never does. Where one is at the track's current name, as extract spells
            // it now, another at the track's own index is an earlier name of it - one extract left beside the current one on a node that cannot rename - and
            // says nothing: its title and flags undid a user's retitle (measured: 'Notes' {} retagged 'Director Notes' {forced}). An apart group goes in as
            // one track per member, so the track speaks for the member whose title it carries (or cut, titleCutFrom), else for the first titled one - the
            // group's union put both of an SDH and Forced pair's flags on one track; a merged group's members naming this track (splitByTrack) speak together.
            const current = currentName(at);
            const heard = f.members.filter((m) => !unheard.has(m));
            const voice = heard.some((m) => m.name === current) ? heard.filter((m) => m.index !== at || m.name === current) : heard;
            const said = !f.apart ? voice : [voice.find((m) => carries(cur, m)) || voice.find((m) => nameTextOf(m.title)) || voice[0]];
            const { wantTitle, nameDisp, wantDisp, nameLang, wantLang, same } = retuneFor(cur, said, f.title);
            // Named by the sidecars that speak for the track: the group's chosen file can be an earlier name that says nothing, or name another index.
            const inFile = `${said.map((m) => logSafe(m.rel)).join(', ')} ${said.length > 1 ? 'are' : 'is'} already in the file`;
            response.infoLog += `☑${streamTag(at)}[deduplicate=${dedupeMode}] ${inFile}${shiftWords(f.shift)} - not importing a second copy${
                taken ? '' : `; the sidecar${said.length > 1 ? 's stay' : ' stays'} on disk`}\n`;
            if (f.bundle) response.infoLog += earlyTwinLine(f);
            // Who speaks for the track once the sidecars in `said` are deleted - the other heard members, picked as `said` picks, else the silenced ones the
            // move and the fold, recomputed without the speakers, leave speaking (freedBy; none is an empty landing, nothing changing), each for the track its
            // own pick names, as no holder agrees with it to move to (`toOf`, aimedAt; the plain/SDH/plain fold put the SDH name here, a twin away) - and
            // what they write on each such track (`land.each`, retagOf, for landWords). The lines' remedies say that, track by track: read off the first
            // silenced name's track alone, the line named one of the two twins that deleting the speakers flagged SDH (measured).
            const holders = holdersOf(f);
            const restHeard = heard.filter((m) => !said.includes(m));
            const freed = restHeard.length || !f.freedBy ? null : f.freedBy(said);
            const after = restHeard.length ? restHeard : f.members.filter((m) => unheard.has(m) && (!freed || freed.has(m)));
            const next = !f.apart || !after.length ? after : [after.find((m) => carries(cur, m)) || after.find((m) => nameTextOf(m.title)) || after[0]];
            const toOf = (m) => (!restHeard.length && holders.find((s) => s.index === aimedAt.get(m))) || cur;
            const landOn = (to, mkv = false) => ({ on: to === cur ? null : to.index, ...retagOf(to, next.filter((m) => toOf(m) === to), f.title, mkv) });
            const tos = [...new Set(next.map(toOf))].filter(Boolean);
            const land = tos.length ? { next: next.map((m) => m.rel), each: tos.map((to) => landOn(to)), later: isMp4 ? tos.map((to) => landOn(to, true)) : [],
                rest: holders.filter((s) => !tos.includes(s)).map((s) => s.index) }
                : freed ? { next: [], each: [], later: [] } : null;
            // What the deletion and the marker below weigh each member by (unapplied): `kept`, the members whose own names give what the track lacks;
            // `quiet`, those of them the track does not take its name from (unspokenLine), in either mode; `named`, those whose title or language it lacks.
            Object.assign(f, { said, wantTitle, land });
            const kept = f.members.map((m) => [m, unapplied(f, m, holders)]).filter(([, u]) => isUnapplied(u));
            const quiet = kept.filter(([m]) => !said.includes(m));
            Object.assign(f, { kept: kept.map(([m]) => m), quiet: quiet.map(([m]) => m), named: kept.filter(([, u]) => u.title || u.lang).map(([m]) => m) });
            if (metadataMode === 'sidecar') for (const [m, u] of quiet) response.infoLog += unspokenLine(at, m.rel, u, said.map((x) => x.rel), land);
            if (same) continue;
            const named = [logSafe(nameLang), wantTitle === null ? '' : logSafe(wantTitle), ...nameDisp].filter(Boolean).join(' ');
            if (metadataMode !== 'sidecar') {
                response.infoLog += `☑${streamTag(at)}[method_import_metadata=${metadataMode}] The sidecar name and the embedded track disagree on metadata `
                    + `- keeping the track's own (name: ${named})\n`;
                continue;
            }
            const outIdx = keptSubs.findIndex((s) => s.index === at);   // position among the SURVIVING subtitle streams (see retagArgs)
            if (wantTitle !== null) titleWritten.add(at);
            // A track two groups retune - one matched exactly and one found with its timing moved, each naming it - takes ONE tag set: the later group's
            // language and flags, and the earlier's title where the later writes none, which is what ffmpeg kept of two (it writes only a slot's last
            // -metadata key and -disposition: two sets read back the later group's flags under the earlier's title while Expected results said the
            // earlier's flags; measured on 8.1.2).
            const prior = retuned.get(at);
            const title = wantTitle ?? prior?.title ?? null;
            // An empty Set spreads to an empty array, so the '0' sentinel still applies.
            retuned.set(at, { args: retagOne(outIdx, wantLang, title, [...wantDisp]), title, from: said.map((m) => logSafe(m.rel)).join(', ') });
            retuneMeta = [...retuned.values()].map((t) => t.args).join('');
            const record = { index: at, lang: wantLang, title: title ?? getTagCI(cur?.tags, 'title'), disp: [...wantDisp] };
            if (prior) retunes.splice(retunes.findIndex((t) => t.index === at), 1, record);
            else retunes.push(record);
            const writes = [logSafe(nameLang && langWritten(nameLang)), wantTitle === null ? '' : logSafe(wantTitle), ...nameDisp].filter(Boolean).join(' ');
            const over = !prior ? '' : ` - its language${wantTitle === null ? '' : ', title'} and flags replace those of the retag from ${prior.from} above,`
                + ' which names the same track';
            response.infoLog += `☐${streamTag(at)}[method_import_metadata=sidecar] Retagging the track already in the file from ${
                said.map((m) => logSafe(m.rel)).join(', ')} (${writes || 'no language or flags'})${over}\n`;
        }

        // A sidecar this plugin imported, UNCHANGED since (its text still hashes to the one the marker recorded), whose content the file no longer holds,
        // was removed by something else after the import - clean_and_remux's language_sub or remove_sub_sdh on the next cycle, or the user. Importing it
        // again undoes that removal every cycle: the two plugins alternate import and drop, the presets alternate too, so Tdarr's identical-arguments
        // guard never fires and the worker remuxes the file forever (measured with language_sub=eng and a French sidecar, and with remove_sub_sdh=all and
        // the imported closed captions). So the removal stands, the sidecar stays on disk, and the line says how to bring it back. An EDITED sidecar
        // hashes differently and is imported as usual, and an extract that takes a subtitle out drops it from the marker, so extract -> reimport still
        // round-trips. Proof of absence is the content: a probe that cannot run proves nothing, and the import then goes ahead as before.
        const goneSinceImport = (f) => {
            if (!f.members.every(unchangedSinceImport)) return false;
            const surviving = survivingTextHashes();
            if (!surviving) return false;
            return f.bundle ? bundleInFile(f, surviving.values()) === false : !sidecarMatch(f, isMp4, surviving.values());
        };
        // The text tracks a group's earlier import here still matches by metadata (alreadyEmbedded's test, against the track written for it), or null when
        // the marker records no such import of its text: a member listed with the hash its text still has, or - identical-text copies being apart groups
        // under deduplicate=disabled - any entry recorded with the group's text. An entry with no hash (a file version 3.46.0 imported) cannot tell an edit
        // from the original, so it records none; an edit is a real arrival.
        const importedTracks = (f) => {
            const sha = !f.bundle && sidecarContent(f)?.sha1;
            const m = sha && markerEntries.filter((e) => e.sha && sha.startsWith(e.sha))
                .map((e) => f.members.find((x) => x.rel === e.rel) || parseSidecarRel(e.rel)).find((x) => x && alreadyEmbedded(x));
            return m ? embeddedSubs.filter((s) => isTextSub(s) && metaMatchesStream(s, writtenAs.get(m.rel) || m, isMp4)) : null;
        };
        // Such a track in a text format the sidecar's round trip does not read back as (TEXT_SUB's ext) was converted since - a .vtt imported into mp4 and
        // moved to mkv is subrip now - so the two texts cannot be compared and the group arrives here; it lost nothing, and is not removed.
        const otherFormat = (f, tracks) => !!tracks?.length
            && !tracks.some((s) => TEXT_SUB[codecNameOf(s)].ext === TEXT_SUB[isMp4 ? 'mov_text' : sidecarCodec(f)].ext);
        // Takes out of toMux, last first, every group `test` answers for, and hands it to `report` with that answer.
        const withdraw = (test, report) => {
            for (let k = toMux.length - 1; k >= 0; k -= 1) {
                const why = test(toMux[k]);
                if (why) report(toMux.splice(k, 1)[0], why);
            }
        };
        withdraw((f) => { const tracks = importedTracks(f); return otherFormat(f, tracks) && tracks; }, (f, tracks) => {
            response.infoLog += `☒${logSafe(f.rel)} was imported by an earlier pass, and its track is in the file as ${[...new Set(tracks.map(codecNameOf))]
                .join(' or ')} now, whose text cannot be compared with the sidecar's - not importing it again, and the sidecar stays on disk\n`;
        });
        // The marker is written whole, so the record of a group withdrawn below survives only while its entry does: every marker rebuilt below carries
        // carriedRels, or the first pass with other work to do (a new sidecar, a retune, a dedup drop) would erase it and the next pass would import the
        // subtitle again.
        const carriedRels = [];
        // An unchanged sidecar whose earlier import is still in the file, read back otherwise by this ffmpeg: a WebVTT 7.1.4 imported into mp4 with a
        // <i.loud>, whose italic 8.1.2's conversion keeps and 7.1.4's dropped, or a bundle an earlier import placed at other times. A track the marker's
        // entry names by metadata (importedTracks) holds its round trip's cue texts without their tags (untaggedCueKey), or a track holds the bundle's
        // subtitle apart from its timing (timingApart). Such a group is settled as any the file holds: called removed, its remedy (a rename) imported a
        // second copy. Post-processing keeps the sidecar, since no track is its text as this ffmpeg reads it. A bundle whose track holds it early by the
        // start ffmpeg reads off it (earlyImportOf) went in without that start, and is said so on every pass: the bundle is the correctly timed copy, and
        // the line names the repair, which is the user's to make - nothing is written, and its marker entry is carried. With an entry that recorded no hash
        // deleting the track is the whole repair: goneSinceImport holds back only an entry with one, so the next pass imports the bundle.
        const readOtherwise = (f) => {
            // A bundle whose every entry recorded no hash - one a version that recorded none imported, early as well - cannot be held to its import, but the
            // track sitting exactly its start early is that import's signature, and only that is taken: any other goes on as before.
            if (f.bundle && f.members.every((m) => importedSet.has(m.rel) && !markerSha.get(m.rel))) {
                const all = survivingTextHashes(); const early = all && earlyImportOf(f, [...all.keys()]);
                if (early) return { ...early, hashless: true };
            }
            const surviving = f.members.every(unchangedSinceImport) && survivingTextHashes();
            if (!surviving) return false;
            if (f.bundle) {
                const t = bundleContent(f)?.timing;
                if (!t || ![...surviving.keys()].some((idx) => embeddedTiming.get(idx)?.key === t.key)) return false;
                return earlyImportOf(f, [...surviving.keys()]) || true;
            }
            sidecarRoundTripHash(f, isMp4);
            const key = roundTripUntagged.get(`${isMp4 ? 'mp4' : 'mkv'}|${f.rel}`);
            return !!key && !!importedTracks(f)?.some((x) => surviving.has(x.index) && embeddedUntagged.get(x.index) === key);
        };
        withdraw(readOtherwise, (f, early) => {
            carriedRels.push(...f.members.map((m) => m.rel));
            const names = f.members.length > 1 ? `${f.members.length} copies of it (${f.members.map((m) => m.rel).join(', ')})` : f.rel;
            response.infoLog += early === true ? `☑Skipping ${names} - already embedded by an earlier pass\n`
                : `☒${streamTag(early.index)} ${logSafe(f.rel)} was imported ${earlyWords(early)} early by an earlier sub_worker version: this track`
                    + ` holds its subtitle with every cue ${earlyWords(early)} before the bundle's - not importing it again, and the bundle stays on disk as`
                    + ` the correctly timed copy; to repair it, delete this track from the file${early.hashless ? ', and the next pass imports the bundle'
                        : ' and rename the bundle, which then imports'} at its own times\n`;
        });
        // Identical-text sidecars went in as ONE track carrying every member's flags (the merge, above), so a plain sidecar's text left with an SDH twin's
        // flag: remove_sub_sdh=all took the merged track and no subtitle of the text was left (measured). The line names them all, and where some give the
        // sdh role (a token or the title) and some do not, the way back proven on a real loop: delete the SDH ones and rename the others, which unchanged
        // are withdrawn here as removed, alone or each as its own group under deduplicate=disabled; with the sdh token dropped, a title that gives the role
        // still went in, and remove_sub_sdh=all took it again (measured). Where every name gives the role, so does any rename that keeps it - a token, or a
        // word in the title clean_and_remux reads as SDH - and the track went in SDH and was taken again (measured), so the rename the line asks drops both,
        // quoting the words each title gives the role by: told of SDH or CC words alone, a rename keeping 'Hard of Hearing' went back in SDH (measured).
        const SDH_DISP = DISPOSITIONS.find((d) => d.token === 'sdh');
        const sdhDropWords = (ms) => {
            const titled = ms.map((m) => roleWordsNamed(m, SDH_DISP)).filter((w) => w.length);
            const words = [...new Map(titled.flat().map((w) => [w.toLowerCase(), `'${logSafe(w)}'`])).values()];
            const quoted = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
            return `dropping ${[quoted && `${quoted} from the title${titled.length > 1 ? 's' : ''}`,
                ms.some((m) => tokensOf(m).includes('sdh')) && 'any .sdh, .cc or .hi token'].filter(Boolean).join(' and ')}, to bring the text back as a track`
                + ' without the sdh role';
        };
        const allSdh = (f) => f.members.every((m) => nameRoles(m).includes('sdh'));
        const goneMergedLine = (f) => {
            const named = (ms) => ms.map((m) => logSafe(m.rel)).join(', ');
            const sdh = f.members.filter((m) => nameRoles(m).includes('sdh')); const rest = f.members.filter((m) => !sdh.includes(m));
            const flags = f.disp.length ? ` carrying all their flags (${f.disp.join('+')})` : '';
            return `☒${named(f.members)} were imported by an earlier pass as one track${flags}, which has since been removed from the file (by another plugin's`
                + ' subtitle filter, or by hand) - not importing them again, which would undo that every cycle; the sidecars stay on disk - '
                + `${sdh.length && rest.length ? `delete ${named(sdh)} and rename ${named(rest)} to bring the text back as a track without the sdh role`
                    : allSdh(f) ? `rename them, ${sdhDropWords(f.members)}` : 'rename them to import them again'}\n`;
        };
        withdraw(goneSinceImport, (f) => {
            carriedRels.push(...f.members.map((m) => m.rel));
            response.infoLog += isCcSidecar(f.rel)
                ? `☒[embedded_cc=enabled] The closed captions imported from ${logSafe(f.rel)} have since been removed from the file (by another plugin's `
                    + 'subtitle filter, or by hand) - not importing them again; that hidden sidecar now holds the only copy\n'
                : f.members.length > 1 && !f.apart ? goneMergedLine(f)
                    : `☒${logSafe(f.rel)} was imported by an earlier pass and has since been removed from the file (by another plugin's subtitle filter, or by `
                    + `hand) - not importing it again, which would undo that every cycle; the sidecar stays on disk - ${
                        allSdh(f) ? `rename it, ${sdhDropWords(f.members)}` : 'rename it to import it again'}\n`;
        });
        let refusedText = 0;
        // A copy cut short of a subtitle the file still holds is held back: muxed, it went in as a partial second track of the same language and title, which
        // no player tells from the whole one, and under remove_source=true post-processing then deleted it (measured on 8.1.2: an srt and a bundle cut to 20
        // of their 40 cues, a killed extract's bundle holding 98 of 1200, renumbered or not). Its candidates are the text tracks whose own sidecar name it is
        // at their index (atIndex) - a bundle's styled, a caption sidecar's (ccCaptionNames) none - and the extract's own 'short' decides, so the line may
        // say to delete it. Nothing records it, so it stays on disk, named every pass; a title of its own makes it no track's, and it goes in. It is judged
        // ahead of the refusals below: a copy cut inside a multibyte character ends in a byte that is not UTF-8, and the re-save advice is no remedy for a
        // cut (cueTimesFit reads the U+FFFD it decodes to).
        withdraw((f) => {
            for (const m of f.members) {
                const read = m.bundle ? bundleContent(m) : null;
                const origins = ccCaptionNames.includes(m.name) || (m.bundle && !read) ? [] : embeddedSubs.filter((s) => isTextSub(s)
                    && (!m.bundle || isStyledSub(s.codec_name)) && atIndex(m.name, s.index) === sidecarBasename(s, m.bundle));
                for (const s of origins) {
                    const verdict = existingSidecarVerdict(s, m.rel, m.bundle, embeddedSubs, libPathOf(m.rel), read);
                    if (verdict.state === 'short') return { ...verdict, index: s.index };
                }
            }
            return '';
        }, (f, cut) => {
            refusedText += 1;
            const n = f.members.length; const it = plural(n, 'it', 'them'); const its = plural(n, 'its', 'their');
            const from = `the subtitle ${plural(n, 'it was', 'they were')} extracted from, still in the file,`;
            response.infoLog += `☒${streamTag(cut.index)} Not importing ${f.members.map((m) => logSafe(m.rel)).join(', ')} - ${its} last cue is at`
                + ` ${cut.last.toFixed(2)} s ${cut.inside ? `and stops partway through the cue ${from} has there`
                    : cut.lacks ? `and lacks the last ${plural(cut.lacks, 'cue', `${cut.lacks} cues`)} ${from} has`
                        : `but ${from} has its last at ${cut.streamLast.toFixed(2)} s`}: an extract cut short,`
                + ` or an edit that cut the end; delete ${it}, or give ${it} a title of ${its} own if the`
                + ' cut is your own edit\n';
        });
        // A sidecar ffmpeg cannot read whole (sidecarContent's unreadable) is never muxed. Not UTF-8: the track would hold only the cues ffmpeg could
        // decode - into mp4 at once, into Matroska as raw bytes every later read drops - and with more than two thirds undecodable the job fails. A NUL:
        // the track ends at it, and UTF-16 without its mark fails the job as an srt (exit 183) and imports as an empty track as an ass or vtt (exit 0; both
        // measured on 8.1.2). Refused, never converted: no character set can be told from the bytes alone. Nothing records it, so it stays on disk and is named
        // on every pass until it is re-saved.
        // Into mp4 the whole file must be UTF-8 (unreadableMp4): mov_text puts an ass font name into every cue it gives back, so a legacy byte in one is a
        // cue's (measured on 8.1.2: each cue extracted back as <font face="Fr\xe9d">, and that srt re-read loses all three, exit 69).
        withdraw((f) => (f.bundle ? '' : sidecarContent(f)?.[isMp4 ? 'unreadableMp4' : 'unreadable']), (f, why) => {
            refusedText += 1;
            response.infoLog += `☒Not importing ${f.members.map((m) => logSafe(m.rel)).join(', ')} - it ${why}, which ffmpeg cannot read whole; save it as`
                + ' UTF-8 to import it\n';
        });
        // A webm stores only WebVTT, and subWebmFits can judge only the name, before any fetch. A loose sidecar named .vtt that ffmpeg reads as another
        // format (sidecarKind: an srt or ASS saved as .vtt) goes in as that and the webm muxer refuses it at header write, failing the whole import on
        // every requeue (measured on 8.1.2: exit 234). Refused as the name gate refuses one; nothing records it, so it stays on disk, named every pass.
        withdraw((f) => (dstContainer === 'webm' && !f.bundle && sidecarContent(f) && sidecarContent(f).kind !== 'vtt' ? sidecarContent(f).kind : ''),
            (f, kind) => {
                refusedText += 1;
                response.infoLog += `☒Not importing ${f.members.map((m) => logSafe(m.rel)).join(', ')} - it holds ${kind === 'ass' ? 'an ASS' : 'an srt'}`
                    + ' subtitle, which ffmpeg reads as that whatever its name, and a webm target stores only WebVTT subtitles, so it stays on disk; convert it'
                    + ' to WebVTT, or remux to mkv (clean_and_remux does that) and run import again\n';
            });
        // A sidecar ffmpeg will not mux (sidecarMuxRefused), or a bundle it cannot open (bundleUnreadable: an empty, event-less or cut-short
        // one - exit 183, 187 or 251 measured on 8.1.2), would fail the whole import run, every other sidecar with it, on every requeue. A
        // bundle it opens but whose subtitle it cannot decode (not UTF-8) muxes, but every read of the track it makes fails (exit 0, then 69,
        // measured on 8.1.2), so it is refused like a loose sidecar that is not UTF-8. A loose sidecar with no cue (sidecarContent's noCues: a
        // 0-byte or header-only .vtt or .ass, or a WebVTT whose cues are all empty) muxes, as a track with nothing in it that no content can
        // ever confirm. A bundle ffmpeg could not be run on gives no start (bundleStart), which its import needs: gone since the scan, or a read that failed
        // or ran out of time, it would fail the run or go in early. Each is left out and named, and the others go in; nothing records it, so it stays on
        // disk until it is fixed or deleted, or a later pass reads it.
        withdraw((f) => {
            const refused = f.bundle ? bundleUnreadable(f) : sidecarMuxRefused(f, isMp4);
            return refused ? 'refused' : f.bundle && bundleStart(f) === undefined ? 'unread'
                : !f.bundle && sidecarContent(f)?.noCues === true ? 'empty' : '';
        }, (f, why) => {
            refusedText += 1;
            const what = why === 'empty' ? 'it holds no subtitle, and importing it would add an empty track; fix or delete it'
                : why === 'unread' ? 'ffmpeg could not read this styled-subtitle bundle to find where its first cue starts, and without that every cue would go'
                    + ' in that much early; a later pass tries again'
                : !f.bundle ? `ffmpeg cannot read it as a subtitle file${isMp4 ? `, or the ${dstContainer} muxer refuses it (an empty file, an srt whose`
                    + ' cues have no numbers, or a cue that ends before it starts' : ' (an empty file, or an srt whose cues have no numbers'}?), and muxing it`
                    + ' would fail the whole import; fix or delete it'
                    : bundleMemo.get(f.rel)?.opened ? 'the subtitle in this styled-subtitle bundle is not text ffmpeg can decode (not UTF-8?), so it is'
                        + ' not imported; it and its fonts are still in the bundle - take them out with mkvextract and convert the subtitle to UTF-8 to'
                        + ' import it'
                        : 'ffmpeg cannot open this styled-subtitle bundle (a bundle of a subtitle with no events, or an export cut short), and muxing it would'
                        + ' fail the whole import; mkvextract can still take out any fonts it holds - then delete it';
            response.infoLog += `☒Not importing ${f.members.map((m) => logSafe(m.rel)).join(', ')} - ${what}\n`;
        });
        // A group no one title covers (apart) goes in as one track per sidecar, each under its own name as deduplicate=disabled imports it, and each is
        // consumed as a merged group's members are.
        for (let k = toMux.length - 1; k >= 0; k -= 1) {
            const f = toMux[k];
            if (!f.apart) continue;
            toMux.splice(k, 1, ...f.members.map((m) => ({ ...m, members: [m] })));
            const named = [...new Set(f.members.map((m) => m.title).filter(Boolean))].map((t) => `'${logSafe(t)}'`).join(', ');
            response.infoLog += `☒[deduplicate=${dedupeMode}] Importing ${f.members.length} identical-text sidecars as ${f.members.length} tracks (${
                f.members.map((m) => logSafe(m.rel)).join(', ')}) - no one of their titles (${named}) keeps every role their names give, and one track`
                + ' would lose a role\n';
        }
        // A sidecar the track takes its name from stays while a name it silences (quiet) stays on disk, as does every other sidecar of a text one of whose
        // names says nothing for any track (shows), and all stay out of the marker in every mode, so no post-processing pass deletes them either: deleted,
        // they left that name to speak alone on the next pass (measured: an SDH name whose track remove_sub_sdh=all took flagged the plain twin SDH, and the
        // same filter took that too), or after a later shift of the tracks (a dub audio_clean removed). They go once the quiet name is deleted or agrees.
        // A quiet member of its own (an earlier name, an apart group's other member) stays for what its name gives and is said so (keptName,
        // unspokenLine), so it shows nothing: held, its line was the hold's, whose remedy did not release it.
        const quietAll = new Set(alreadyInFile.flatMap((f) => f.quiet));
        const showing = (f, m) => (f.quiet.includes(m) ? [] : (shows.get(m)?.silenced || []).filter((x) => quietAll.has(x)));
        const speaksOver = (f, m) => f.quiet.length > 0 && f.said.includes(m);
        const heldBack = new Set(alreadyInFile.flatMap((f) => f.members.filter((m) => speaksOver(f, m) || showing(f, m).length).map((m) => m.rel)));
        const holdBackLine = (f) => {
            if (!removeSource) return '';
            const over = f.quiet.length ? silencingLine(f.embeddedAt, f.said.map((m) => m.rel), f.quiet.map((m) => m.rel), f.land) : '';
            const holders = holdersOf(f);
            return over + f.members.filter((m) => !speaksOver(f, m) && showing(f, m).length).map((m) => {
                const quiet = showing(f, m); const twins = [...new Set(quiet.map((x) => x.index))].filter((i) => holders.some((s) => s.index === i));
                const sh = shows.get(m); const freed = sh.freed(); const speak = (i) => quiet.filter((x) => x.index === i && freed.has(x));
                const retagsOf = (mkv) => twins.filter((i) => speak(i).length)
                    .map((i) => ({ i, ...retagOf(holders.find((s) => s.index === i), speak(i), f.title, mkv) })).filter((r) => !r.same);
                const retags = retagsOf(false); const later = isMp4 && !retags.length ? retagsOf(true).filter((r) => r.gained.includes('sdh')) : [];
                const lost = (retags.length ? retags : later).filter((r) => r.gained.includes('sdh'));
                const exposed = lost.length && sh.home !== null && !lost.some((r) => r.i === sh.home) && sh.silenced.some((q) => !freed.has(q))
                    ? sh.home : null;
                return showsLine(f.embeddedAt, m.rel, quiet, sh.moved && m.index !== null && twins.length > 0, twins, {
                    freed: quiet.filter((x) => freed.has(x)), retags, later, exposed,
                    all: exposed !== null && holders.every((s) => s.index === exposed || lost.some((r) => r.i === s.index)),
                    rest: holders.filter((s) => !lost.some((r) => r.i === s.index)).map((s) => s.index) });
            }).join('');
        };
        // Such a sidecar a marker already lists - written by an earlier pass, before the quiet name was there or by an earlier version - is deleted by the
        // next accepted job's post-processing however this pass keeps it (measured: the keep line said, then the sidecar deleted, and the quiet name retagged
        // the track the job after). So under remove_source=true the marker is rewritten without it, one lossless remux if nothing else is written. So is a
        // member kept for its own title or language (offMarker: a quiet one, and under 'embedded' the one the track takes its name from, a lone sidecar
        // included), the only record of them: post-processing deleted an earlier name whose title was its only difference, and a lone sidecar an earlier
        // version listed whose title or language the track lacks, right after the pass said it stays (measured). One kept for a role alone stays listed:
        // post-processing weighs a role itself (deletionLoss) and keeps it, so taking it off would cost the remux for nothing.
        const offMarker = new Set(alreadyInFile.flatMap((f) => [...f.quiet, ...f.named]).map((m) => m.rel));
        const unlist = removeSource ? [...new Set([...heldBack, ...offMarker])].filter((rel) => importedSet.has(rel)) : [];
        // Is there anything to write to the FILE at all: a sidecar to mux, a metadata retune, a dedup drop, or a marker to rewrite. One closure, because the
        // two cleanup shortcuts below must be its EXACT negation, the mux branch its plain form, and the caption hold asks it again once it has taken its
        // sidecars out - hand-spelled copies are chances for them to stop agreeing (one that missed the marker rewrite kept a held-back sidecar listed).
        const muxDue = () => toMux.length > 0 || !!retuneMeta || removedIndices.size > 0 || unlist.length > 0;
        const nothingToMux = !muxDue();

        // Sidecars that were only ever redundant, with nothing to mux alongside them. Both cleanup shortcuts below run on nothingToMux
        // alone (see there), so a queued embedded-dedup drop is never discarded. A sidecar whose import stripped something stays
        // whichever route would remove it (deletionLoss) - said once, here, for both, against every track holding its text (holdersOf).
        // Each member of an identical-text group is judged by its own name: judged by the group's tokens, a plain 'u.en.srt' beside
        // 'u.en.sdh.srt' was kept forever, said to give the sdh role, so a group may lose some members and keep the rest.
        // A name the import does not apply (unapplied) stays, said under method_import_metadata=embedded here and under 'sidecar' where the import passed it
        // over. `advise`: sidecar would write it, the member speaking for the track under the title it would write - the sdh role too, where the name
        // gives it and the track has not.
        const keptName = (f, m, holders) => {
            const u = unapplied(f, m, holders);
            if (isUnapplied(u) && removeSource && metadataMode === 'embedded') {
                response.infoLog += keptByEmbeddedLine(f.embeddedAt, m.rel, u, f.said.includes(m) && (!u.title || f.wantTitle === m.title),
                    nameRoles(m).includes('sdh') && !isSdh(keptSubs.find((s) => s.index === f.embeddedAt)));
            }
            return u;
        };
        // A lone name kept in the mp4 family for a role its title alone gives (deletionLoss) writes nothing there, but moved to Matroska it speaks: it
        // retitles the track it names, and remove_sub_sdh=all takes it (measured: a lone 'English CC' name kept in an mp4, the file then moved to mkv,
        // left no subtitle), so its keep line says so.
        const laterLoss = (f, m) => {
            const cur = isMp4 && f.said?.length === 1 && f.said[0] === m ? keptSubs.find((s) => s.index === f.embeddedAt) : null;
            const r = cur ? retagOf(cur, f.said, f.title, true) : null;
            return r && !r.same && r.gained.includes('sdh') && titleSdh(r.title) ? `; while it stays, moving the file to Matroska gives s${cur.index} ${
                [r.title && `the title '${logSafe(r.title)}'`, roleWords(r.gained)].filter(Boolean).join(' and ')}${SDH_REMOVED_WORDS}${
                laterRest(f.holders.filter((s) => s !== cur).map((s) => s.index))}` : '';
        };
        const deletable = (nothingToMux && removeSource) ? alreadyInFile.map((f) => {
            f.holders = holdersOf(f);
            response.infoLog += holdBackLine(f);
            const members = f.members.filter((m) => {
                // Held, it still says what its own name keeps (keptName), as a pass that muxes says it: its keep line's remedy does not release that.
                if (heldBack.has(m.rel)) { keptName(f, m, f.holders); return false; }
                // A hidden caption staging sidecar is the memo that stops ccPlan decoding the whole video for the captions again until awk_cc records
                // their import or their removal, and this branch writes neither: deleted here, the next pass read them out again (measured: every second
                // requeue). It stays only while the video may still hold captions (the A53 probe; one that cannot answer counts as may). A visible one,
                // which extract writes and a media server lists beside the track holding its text, goes as before, at one more read into the hidden memo.
                if ((m.rel === ccName || m.rel === ccName2) && !ccHas(CC_TOKENS.imported) && !ccHas(CC_TOKENS.removed) && ccProbeVerdict() !== false) {
                    response.infoLog += `☑[remove_source=true] Keeping ${logSafe(m.rel)} although its text is already in the file - it is the memo that`
                        + ' stops the captions being read out of the video again, so it stays until they are removed from the video\n';
                    return false;
                }
                const u = keptName(f, m, f.holders);
                const loss = deletionLoss(f, f.matchedBy, isMp4, f.holders, u.roles, m);
                if (loss) response.infoLog += keepForLossLine(m.rel, loss, !rolesUnshown(m, f.holders).some((t) => !u.roles.includes(t)), laterLoss(f, m));
                return !loss && !isUnapplied(u);
            });
            return members.length ? { ...f, members } : null;
        }).filter(Boolean) : alreadyInFile;
        // Deleting them needs a WRITABLE library view, which placeViaApi() is the negation of: a read-only mount refuses the unlink, and without any mount
        // workLibDir() is the node-local mirror - under text_file the sidecars there are this run's own downloaded scratch copies, so unlinking them reports a
        // deletion that never touched the library. Nor can any other route delete directly (the file API has no delete; with nothing to mux there is no
        // acceptance and no server-side pass), so the placeViaApi() branch buys the server pass instead of claiming a deletion it did not perform.
        if (nothingToMux && deletable.length && removeSource && placeViaApi()) {
            const stranded = deletable.flatMap((f) => f.members.map((m) => m.rel));
            // Forcing twice for the same sidecar is worse than not forcing at all: Tdarr ERRORS a file whose consecutive passes emit identical arguments
            // (its own infinite-transcode-loop guard), so a repeat does not merely waste a remux, it quarantines the video. The marker is the record of
            // what an earlier pass already queued, and it is checked DIRECTLY here rather than through alreadyEmbedded, which cannot confirm every listed
            // sidecar - an entry with no hash whose name's 'und' is not the language the track has since been given is one, and would otherwise re-force on
            // every pass. Nothing is lost by stopping: that earlier pass's marker still names them, so post-processing deletes them when it runs.
            if (!stranded.some((rel) => !importedSet.has(rel))) {
                response.infoLog += '☑[remove_source=true] Already queued for removal by an earlier pass - '
                    + 'nothing more to do until the post-processing stage runs\n';
                return endImport(`☑Nothing to import - every ${refusedText ? 'other ' : ''}sidecar was already in the file\n`);
            }
            // The marker is written whole, so anything left out of it is erased. Carry forward every sidecar still on disk that an earlier pass already
            // settled (alreadyEmbedded), exactly as the mux path below does for the same reason: dropped from the marker, it is no longer skipped and the
            // next pass imports it again as a duplicate track. Under deduplicate=disabled, or for a bundle whose fonts the file does not hold, no content test
            // re-settles it, and the marker entry is the whole record. Nothing is unlinked in this branch, so every entry added here still exists.
            const markList = [...new Set([...stranded, ...found.filter(alreadyEmbedded).map((f) => f.rel), ...carriedRels])];
            // The only route left, so it is taken rather than offered: a lossless copy of the whole file is emitted purely to reach the post-processing stage
            // above. Making this a setting would only work for someone who already knew the trap existed, and by then they have been caught by it: asking for
            // the sidecars to be deleted IS asking for whatever it takes. It cannot repeat - one extra pass per file, ever - because the marker stamped here
            // lists them, so the next pass finds them marked (settled, or stopped at the check above), whether or not the deletion that follows succeeded.
            response.infoLog += '☒[remove_source=true] Every sidecar is already in the file and this node cannot delete them from the library - '
                + 'remuxing losslessly, since only an accepted transcode gives the server a pass in which to do it\n';
            for (const rel of stranded) response.infoLog += `☐[remove_source=true] Queued for removal once accepted: ${rel}\n`;
            return commitWithExpected(` -map 0 -c copy${globalMetaArg(SUB_MARKER_TAG, encodeMarkerEntries(markerFor(markList, stranded)))}${
                ccApiRead.length ? ccTagArg(...ccApiRead) : ''}`, streams);   // see endImport
        }
        // Deleting them also needs the file this pass read, the one the content check above hashed, to BE the library file: the text is then in the library
        // when the sidecar goes, so a job that is rejected, cancelled or failed cannot lose it. A plugin after this one in the same job that drops the track
        // still can, since an accepted job's output replaces the library copy; the documented order runs clean_and_remux, the stack's subtitle filter, first,
        // which avoids that. The pass reads the library file on a classic job's first pass and in a Flow before any step has written an output - Tdarr's
        // worker tells the library file from its own cache files by this same path comparison. A caller that names no library file reads file.file as the
        // library, as libFilePath does.
        const readsLibraryFile = String(file._id || file.file || libFilePath || '') === libFilePath;
        if (nothingToMux && deletable.length && removeSource) {
            // A pass that reads the job's own output deletes nothing and writes nothing. A sidecar the marker lists was queued by an earlier pass, and
            // post-processing deletes it once the job is accepted. Any other stays on disk until a pass reads the library file: leaving it loses nothing,
            // and since this plugin lists everything it imports, in an awk stack its text was in the library before the job. A remux to list it is not worth
            // its price - a pass over the whole file and, on an mp4-family file, -movflags use_metadata_tags for the marker, which drops any cover art and
            // writes every iTunes tag as a QuickTime key that Apple players cannot read.
            if (!readsLibraryFile) {
                for (const rel of deletable.flatMap((f) => f.members.map((m) => m.rel))) {
                    response.infoLog += importedSet.has(rel)
                        ? `☑[remove_source=true] Already queued for removal by an earlier pass: ${logSafe(rel)} - post-processing deletes it once the job is `
                            + 'accepted (a Flow has none, so there it stays on disk)\n'
                        : `☒[remove_source=true] Leaving ${logSafe(rel)} on disk - this pass reads the job's own output, not the library file, so it cannot `
                            + 'tell the library holds the text; a pass that reads the library file deletes it\n';
                }
                return endImport(`☑Nothing to import - every ${refusedText ? 'other ' : ''}sidecar was already in the file\n`);
            }
            let gone = 0; const removedRels = new Set();
            for (const [m, f] of deletable.flatMap((g) => g.members.map((x) => [x, g]))) {
                const rel = m.rel;
                try {
                    fs.unlinkSync(libPathOf(rel)); gone += 1; removedRels.add(rel);
                    response.infoLog += `☑[remove_source=true] Deleted sidecar (its content is already in the file${shiftWords(f.shift)}): ${rel}\n`
                        + originalLostLine(m, f.holders || []);
                }
                catch (e) { response.infoLog += `☒[remove_source=true] Could not delete sidecar ${rel}: ${e && e.message ? e.message : e}\n`; }
            }
            response.infoLog += deleteSpentSubtitleList('remove_source=true', removedRels);   // same cleanup whichever route removed them
            return endImport(`☑Nothing to import - every ${refusedText ? 'other ' : ''}sidecar was already in the file${
                gone ? `, ${gone} removed from ${workLibDir()}` : ''}\n`);
        }

        // A retune is a mux of its own: no new inputs and no new maps, just the metadata of a stream that is already there. It rides the same output as any
        // real import when both are due, so a pass that adds one track and retags another does it in a single remux.
        if (!nothingToMux) {
            // ccPlan's owed first-field read (owe1), taken here and only here: a caption sidecar goes into this mux, so the pass would record `imported`
            // and strip. The mapped route reads on a pass of its own. The API routes read in-plugin: a field that reads empty lets the caption sidecars go in
            // and the strip follow; one placed, or a read that failed, holds them all back (ccHold) while the rest goes in, and a later pass stages both or
            // reads again.
            if (ccPlan.owe1 && !ccHold && [...toMux, ...alreadyInFile].some((f) => f.members.some((m) => isCcSidecar(m.rel))) && ccProbeVerdict() === true) {
                response.infoLog += ccPlan.owe1;
                if (!placeViaApi()) return ccReadPass([1]);
                const res = ccReadViaApi([1]);
                response.infoLog += ccApiLines(res, '');
                if (canRecord) ccApiRead = ccApiTokens(res);
                if (!res.empty.length) {
                    ccHold = res.placed.length
                        ? `☑[embedded_cc=enabled] ${res.placed.join(', ')} is imported on a later pass, together with the second caption field's sidecar\n`
                        : '☒[embedded_cc=enabled] Importing no caption sidecar on this pass: the first caption field could not be read again, and the caption'
                            + ' sidecars go into the file only all together - a later pass reads it again\n';
                    response.infoLog += ccHold;
                    for (const list of [toMux, alreadyInFile]) {
                        for (let k = list.length - 1; k >= 0; k -= 1) if (list[k].members.some((m) => isCcSidecar(m.rel))) list.splice(k, 1);
                    }
                    if (!muxDue()) return endImport('☑No other subtitle sidecars to import on this pass\n');
                }
            }
            // Mux one track per group. Extra -i inputs go on the OUTPUT side of the preset, so the video being transcoded stays input 0.
            let inputSide = ''; let extraMaps = ''; let meta = retuneMeta; let fontsFrom = null;   // fontsFrom: the bundle whose whole font set goes back
            const restored = new Set(); const fontsBackList = [];   // the font hashes this mux adds, and the fonts for Expected results
            toMux.forEach((f, k) => {
                const outIdx = keptSubs.length + k;
                // A bundle is a container, not raw text, so it takes no -sub_charenc and its subtitle is selected by type (:s:0) rather than by index.
                // ffmpeg moves every input back by the start it reads, a bundle's first cue's time wherever it reads one (readBundleSubtitle), so
                // -itsoffset adds back the start the bundle's read printed (bundleStart): without it every cue went in that much early (measured on 7.1.4
                // and 8.1.2: 1.8 s -> 0.0 s). Where it prints none ffmpeg moves nothing, and none is added (2 s there put the first cue at 4 s).
                // Every font it carries that the file does not hold byte for byte (fontsLacking) goes in with it, once however many bundles of this mux
                // carry it: a file holding fonts of its own - a release that replaced the video, a font of the same name subset another way - needs them as
                // much as a fontless one, and post-processing deletes the bundle only once the file holds them all. Where they cannot be compared, the whole
                // set goes back into a file with no font of its own, once.
                const lacking = f.bundle ? fontsLacking(f) : null;
                const adds = lacking ? lacking.filter((a) => !restored.has(a.hash)) : [];
                const wholeSet = f.bundle && !lacking && !hasFontAttachment && !fontsFrom;
                if (f.bundle) {
                    const start = bundleStart(f);
                    inputSide += `${start ? ` -itsoffset ${start}` : ''} -i "${libPathOf(f.rel)}"`;
                    extraMaps += ` -map ${k + 1}:s:0`;
                    for (const a of adds) { extraMaps += ` -map ${k + 1}:t:${a.i}`; restored.add(a.hash); fontsBackList.push(a); }
                    if (wholeSet) { extraMaps += ` -map ${k + 1}:t?`; fontsFrom = f; }
                } else {
                    inputSide += ` -sub_charenc UTF-8 -i "${libPathOf(f.rel)}"`;
                    extraMaps += ` -map ${k + 1}:0`;
                }
                meta += ` -metadata:s:s:${outIdx} "language=${langMetaValue(f.lang)}"`;
                if (f.title) meta += titleMetaArgs('s', outIdx, f.title, dstContainer);
                // A caption track carries its own awk_cc=imported mark where the container keeps a track tag (Matroska; an mp4 cannot store it): the mark
                // survives language_fill giving the track a language, which the und hearing-impaired shape does not (the imported caption track section).
                if (isMatroskaFamily(dstContainer) && f.members.some((m) => isCcSidecar(m.rel)))
                    meta += ` -metadata:s:s:${outIdx} "${CC_TAG}=${CC_TOKENS.imported}"`;
                // The filename stays the authority on disposition. A loose text sidecar arrives carrying none, so "no tokens" needs no argument at all;
                // a bundle's subtitle brings its own flags through the copy, so "no tokens" has to be written as an explicit 0 or a token the user
                // removed by renaming would silently come back.
                if (f.disp.length) meta += ` -disposition:s:${outIdx} ${f.disp.join('+')}`;
                else if (f.bundle) meta += ` -disposition:s:${outIdx} 0`;
                if (isMp4) meta += ` -c:s:${outIdx} mov_text`;
                // On the sidecar's own output slot, the one -metadata:s:s above names: ffmpeg ignores a -bsf specifier that matches no stream, silently.
                const dropsEmptyCues = !f.bundle && isMatroskaFamily(dstContainer);
                if (dropsEmptyCues) meta += ` -bsf:s:${outIdx} ${VTT_EMPTY_CUE_DROP}`;
                // Report EVERY flag being restored, the pre-language ones included - they are the whole reason that slot exists, and a line naming only the
                // roles would say "(chi forced)" while writing forced+original, or nothing at all for a sidecar carrying visual_impaired alone. A flag the
                // output does not store (storedTokens) is said lost instead of promised.
                const flagsBack = storedTokens(tokensOf(f));
                const flagsLost = tokensOf(f).filter((t) => !flagsBack.includes(t));
                const flagText = flagsBack.length ? ` ${flagsBack.join('+')}` : '';
                // A bundle whose subtitle a track holds goes in only because the file is not shown to hold every font it carries (holdingOf): the subtitle
                // goes in again with them. One whose subtitle could not be read out is not said to differ.
                const compared = !!embeddedHashes && embeddedHashes.size > 0;
                const subHeld = f.bundle && compared ? bundleInFile(f, embeddedHashes.values()) : null;
                const twin = subHeld ? keptSubs.find((s) => embeddedHashes.get(s.index) === bundleContent(f).sha1) : null;
                const origin = twin || f.members.find(stillEmbedded);
                if (origin) {
                    response.infoLog += `☒${streamTag(origin.index)} Importing ${f.rel} as a SECOND copy - ${twin
                        ? `its subtitle is already in the file, but ${lacking?.length
                            ? `not its ${fontWords(lacking)}, which go${lacking.length > 1 ? '' : 'es'} in with this second copy of the subtitle`
                            : "its fonts could not be compared with the file's"}`
                        : `a stream at its index with its language and title is still in the file${compared && (!f.bundle || subHeld === false)
                            ? ' and its text differs' : ''}`
                    }, so both will be present\n`;
                }
                if (f.members.length > 1) response.infoLog += `☑[deduplicate=${dedupeMode}] Deduplicated ${f.members.length} identical-text sidecars -> ${
                    f.rel} (${f.lang}${flagText})\n`;
                response.infoLog += `☐Import ${f.rel} -> subtitle ${outIdx} (${langWritten(f.lang)}${flagText})`
                    + `${wholeSet || (adds.length && adds.length === bundleContent(f).fonts.length) ? ' and its bundled font attachments'
                        : adds.length ? ` and its ${fontWords(adds)} the file lacks` : ''}\n`;
                if (flagsLost.length) {
                    response.infoLog += `☒The ${flagsLost.join(' and ')} flag${flagsLost.length > 1 ? 's' : ''} ${logSafe(f.rel)} names ${
                        flagsLost.length > 1 ? 'are' : 'is'} lost in this import - ${unstoredText(flagsLost)}\n`;
                }
                // A WebVTT cue ffmpeg's reader takes as part of the block above it, or never reaches, is not imported: one with no blank line between it and
                // the header, a NOTE or another cue - and where lines end at CR alone the first cue, as the header's first blank line ends no block (vttBlocks)
                // - or one past a timing it cannot read (measured on 8.1.2). Counted by the round trip post-processing names the loss by (deletionLoss).
                const own = sidecarContent(f); const lost = own?.kind === 'vtt' && sidecarRoundTripHash(f, isMp4)
                    ? own.cues - roundTripCues.get(`${isMp4 ? 'mp4' : 'mkv'}|${f.rel}`) : 0;
                if (lost > 0) {
                    response.infoLog += `☒Importing ${logSafe(f.rel)} drops ${lost} of its ${own.cues} cues - ffmpeg's WebVTT reader takes a cue only after a`
                        + ' blank line (two after the header where lines end at CR alone) and stops at a timing it cannot read; the sidecar keeps them\n';
                }
                const cut = isMp4 ? own?.cutByOverlap : 0;
                if (cut) {
                    response.infoLog += `☒Importing ${logSafe(f.rel)} into ${dstContainer} cuts short ${cut} cue${cut === 1 ? '' : 's'} - mov_text shows one`
                        + ' cue at a time, so a cue ends where the next one starts; the sidecar keeps their timing\n';
                }
                const emptyCues = dropsEmptyCues ? sidecarContent(f)?.emptyVttCues : 0;
                if (emptyCues) {
                    response.infoLog += `☐Leaving ${emptyCues} empty cue${emptyCues === 1 ? '' : 's'} of ${logSafe(f.rel)} out of subtitle ${outIdx}`
                        + ` - an empty WebVTT cue shows nothing, and in ${dstContainer} a reader older than FFmpeg 8 (a player's or a media server's) loses the`
                        + ' next few seconds of video and audio after one\n';
                }
            });
            // Consumed = every sidecar this pass accounted for, INCLUDING the ones already in the file. They are not muxed, but their content is provably
            // embedded, so listing them is what lets remove_source clear them alongside the rest once the transcode is accepted.
            // A name the import does not apply (unapplied) is left out, so the marker lists only names the import wrote or found agreeing and post-processing
            // leaves it on disk too, said as the pass with nothing to mux says it; the marker leaves out a sidecar that silences one too (heldBack).
            const consumed = toMux.flatMap((f) => f.members.map((m) => m.rel)).concat(alreadyInFile.flatMap((f) => {
                const holders = holdersOf(f);
                response.infoLog += holdBackLine(f);
                return f.members.filter((m) => !isUnapplied(keptName(f, m, holders))).map((m) => m.rel);
            }));
            // Carry prior-pass marks forward for every sidecar STILL ON DISK and still confirmed embedded, so it stays in the skip set across incremental
            // passes (otherwise the next pass re-imports it as a duplicate track). Nothing is unlinked in this stage, so such a sidecar stays listed; one
            // the post-processing pass later deletes simply stops being found, and a marker entry naming a file that no longer exists - or one the file no
            // longer carries - is harmless either way, since the entry only counts while the confirmation agrees with it.
            const priorStillPresent = found.filter(alreadyEmbedded).map((f) => f.rel);
            const markList = [...new Set([...consumed, ...priorStillPresent, ...carriedRels])].filter((rel) => !heldBack.has(rel) && !offMarker.has(rel));
            if (unlist.length) {
                response.infoLog += `☐[remove_source=true] Taking ${unlist.map((rel) => logSafe(rel)).join(', ')} off the marker an earlier pass wrote, so`
                    + ` post-processing does not delete ${unlist.length > 1 ? 'them' : 'it'}${!toMux.length && !retuneMeta && !removedIndices.size
                        ? ' - one lossless remux' : ''}\n`;
            }
            // The caption staging sidecar going in is what ends the caption round trip, and recording that is REQUIRED for the run to converge, not
            // a nicety: remove_source deletes the staging file once it is embedded, so without this token the next pass would find captions in the
            // bitstream and no sidecar, decode them out again, and repeat forever. Keyed on the name because by now the plan has nothing to say -
            // the sidecar's own existence was what stopped it re-extracting this pass. Removing the bitstream copy is remove_source's decision here
            // exactly as it is on extract, and for the same reason - the captions have MOVED to a subtitle track, so leaving them burned into the
            // video shows the user both at once (ccStripOrDefer). `imported` is kept alongside `strip` rather than replaced by it, because that token
            // is the memo that stops this plugin decoding the captions out all over again; only the pair says both things at once.
            // Both fields must be out first (ccStripReady), the video must still hold captions (the A53 probe; one that cannot answer counts as may), and a
            // request already on record is video_clean's to serve (see ccPlan). A held pass records only the read, whatever caption sidecar the marker
            // carried through it (see ccHold). A later pass reads only field 2, and only while its read is not on record behind a field-1 read on record or
            // recorded now (ccPlan's owed field-2 read): with `imported` recorded here nothing else ever reads the captions again, so the line says they stay.
            if (consumed.some(isCcSidecar) && !ccHold) {
                const ccAdd = [CC_TOKENS.imported];
                if (removeSource && ccStripReady() && !ccHas(CC_TOKENS.strip) && ccProbeVerdict() !== false) {
                    const tok = ccStripOrDefer(removedIndices);
                    if (tok) ccAdd.push(tok);
                } else if (removeSource && !ccHas(CC_TOKENS.strip) && !ccHas(CC_TOKENS.removed) && ccProbeVerdict() !== false) {
                    const owed = !ccHas(CC_TOKENS.decoded2) && !ccApiRead.includes(CC_TOKENS.decoded2)
                        && (ccHas(CC_TOKENS.decoded) || ccApiRead.includes(CC_TOKENS.decoded));
                    response.infoLog += `☒${streamTag(ccVideo.index)}[remove_source=true] Not removing the closed captions from the video bitstream - that`
                        + ` ${owed ? 'waits for' : 'needs'} a finished read of both caption fields, and none stands behind ${consumed.filter(isCcSidecar)
                            .join(', ')}${owed ? '' : '; no later pass reads them, so the captions stay in the video beside the imported track'}\n`;
                }
                meta += ccTagArg(...ccAdd, ...ccApiRead);
            } else if (ccApiRead.length) {
                meta += ccTagArg(...ccApiRead);
            }
            // drops first, so the -map 0 they subtract from is still the whole file
            extraMaps = dropMaps(removedIndices) + extraMaps;
            // A track a sidecar name has already retuned is left out of the fold: under method_import_metadata=sidecar the filename is the authority, and two
            // full tag sets aimed at one slot would leave the LAST one standing - the fold - discarding the retune this run just logged as applied.
            const folds = (dupes.retag || []).filter((r) => !retunes.some((t) => t.index === r.index));
            meta += retagArgs(folds, keptSubs);
            const out = `${inputSide} -map 0${extraMaps} -c copy${meta}${globalMetaArg(SUB_MARKER_TAG, encodeMarkerEntries(markerFor(markList, consumed)))}`;
            // The fonts a bundle restores, as the next pass reads them, after every track (outputView): each as ffprobe reads it in the bundle
            // (attachmentHashes) - a copy keeps its codec, file name and mimetype, so the summary names it as it will the copy (a font/ttf one, which
            // ffprobe names no codec, by its file name's extension). Where ffprobe could not read the bundle, by the codec ffmpeg's read of it names.
            const fontView = (a) => ({ codec_type: 'attachment', codec_name: a.codec, index: -1, tags: { filename: a.name, mimetype: a.mime } });
            const fontsBack = [...(fontsFrom ? attachmentHashes(libPathOf(fontsFrom.rel)) || (bundleContent(fontsFrom)?.fonts || []).map((codec) => ({ codec }))
                : []), ...fontsBackList].map(fontView);
            // The arrow is required, not stylistic: a bare .map(sidecarToStream) would hand Array.map's INDEX over as the mp4 flag.
            return commitWithExpected(out, streams.filter((s) => !removedIndices.has(s.index)).concat(toMux.map((f) => sidecarToStream(f, isMp4)), fontsBack),
                (s) => foldedView([...folds, ...retunes], s));
        }

        if (refusedText) return endImport('☒Nothing imported - see the sidecar refused above\n');
        return endImport(importedSet.size ? '☑Sidecars already imported; nothing to do\n' : '☑All matching subtitles already present; nothing to import\n');
        // ====== END IMPORT ======
    } catch (err) {
        failUnexpected(err);
    }
};

module.exports.details = details;
module.exports.plugin = plugin;
