// update on 06/11/2026
// portfolio : https://rx.agi.bd

"use strict";

// Search the Messenger / Facebook Stories music catalogue.
//
// RelayModern persisted query used by the web composer:
//   StoriesCreateMusicSelectorMainPageQuery (doc_id 23943555345255534)
// Results live under data.xfb_music_picker_connection_container.items.edges[].

const utils = require("../../utils/client");

module.exports = function (defaultFuncs, api, ctx) {
  var GRAPHQL_URL = "https://www.facebook.com/api/graphql/";
  var DOC_ID = "23943555345255534";
  var FRIENDLY_NAME = "StoriesCreateMusicSelectorMainPageQuery";
  var PRODUCT = "FB_CAMERA";
  var MAX_COUNT = 50;
  var DEFAULT_COUNT = 20;

  function textOf(node) {
    if (node == null) return "";
    if (typeof node === "string") return node;
    if (typeof node === "object" && typeof node.text === "string") return node.text;
    return "";
  }

  function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return "0:00";
    var total = Math.round(ms / 1000);
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }

  function unwrapTrack(assets) {
    if (!assets || typeof assets !== "object") return null;
    var asset = assets.__typename === "AudioAsset"
      ? assets
      : assets.item && assets.item.__typename === "AudioAsset" ? assets.item : assets;
    if (!asset || typeof asset !== "object") return null;

    var downloads = Array.isArray(asset.progressive_download) ? asset.progressive_download : [];
    var audioUrl = null;
    for (var i = 0; i < downloads.length; i++) {
      if (downloads[i] && typeof downloads[i].url === "string" && downloads[i].url) {
        audioUrl = downloads[i].url;
        break;
      }
    }
    if (!audioUrl) return null;

    var durationMs = Number(asset.duration_in_ms) || 0;
    var cover = (asset.cover_artwork && asset.cover_artwork.uri)
      || (asset.display_image && asset.display_image.uri) || null;
    var id = asset.id == null ? null : String(asset.id);
    if (!id) return null;

    return {
      id: id,
      songId: id,
      audio_cluster_id: id,
      title: textOf(asset.title) || "Unknown title",
      artist: textOf(asset.display_artist) || "Unknown artist",
      album: textOf(asset.album_title) || "",
      durationMs: durationMs,
      duration: formatDuration(durationMs),
      image: typeof cover === "string" ? cover : null,
      audioUrl: audioUrl
    };
  }

  return function searchMusic(query, options, callback) {
    var cb = callback;
    var opt = options;
    if (typeof opt === "function") {
      cb = opt;
      opt = {};
    }
    opt = opt || {};

    var resolveFunc, rejectFunc;
    var returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (typeof cb !== "function") {
      cb = function (err, data) {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    var requested = Number(opt.limit != null ? opt.limit : opt.count);
    var count = Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_COUNT)
      : DEFAULT_COUNT;

    var text = query == null ? "" : String(query).trim();
    var params = { first: count };
    if (text) params.search_text = text;
    if (opt.cursor) params.after = String(opt.cursor);

    var form = {
      av: ctx.userID,
      __user: ctx.userID,
      __a: "1",
      __req: "1",
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: FRIENDLY_NAME,
      doc_id: DOC_ID,
      variables: JSON.stringify({ params: params, product: opt.product || PRODUCT }),
      server_timestamps: "true"
    };
    if (ctx.fb_dtsg) form.fb_dtsg = ctx.fb_dtsg;
    if (ctx.jazoest) form.jazoest = ctx.jazoest;

    defaultFuncs
      .post(GRAPHQL_URL, ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (res) {
        if (res && res.errors && res.errors.length) {
          throw new Error(res.errors[0].message || "Music catalogue query failed");
        }
        var container = res && res.data && res.data.xfb_music_picker_connection_container;
        var edges = container && container.items && Array.isArray(container.items.edges)
          ? container.items.edges
          : [];

        var tracks = [];
        var seen = {};
        for (var i = 0; i < edges.length; i++) {
          var node = edges[i] && edges[i].node;
          if (!node) continue;
          var candidates = [];
          if (node.item) candidates.push(node.item);
          if (Array.isArray(node.sub_items)) candidates = candidates.concat(node.sub_items);
          for (var j = 0; j < candidates.length; j++) {
            var track = unwrapTrack(candidates[j]);
            if (track && !seen[track.id]) {
              seen[track.id] = true;
              tracks.push(track);
            }
          }
        }
        return cb(null, tracks);
      })
      .catch(function (err) {
        return cb(err);
      });

    return returnPromise;
  };
};
