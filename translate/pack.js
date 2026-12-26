/* What the translator downloads once and then keeps on the phone, written by tools/pack.py. eyes: for finding and reading
   text, needed for every language. letters: the ones the reading network knows, in its order. */
(function (root) {
  var PACK = {
    "letters": " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz|~ÀÁÂÄÆÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜßàáâäæçèéêëìíîïñòóôöùúûüœŒ€£°ªº½¼¾×–—‘’“”«»…•·§©®™Ÿÿ²³",
    "parts": {
      "eyes": [
        {
          "name": "runtime.wasm.gz",
          "size": 3798999,
          "sha": "c7c5cae3d83ad05f86531e09c1d63902468c6c2d1896fc99c9583313a6e64bad"
        },
        {
          "name": "find.onnx.gz",
          "size": 3587584,
          "sha": "42cc799c5f3be8a148640df5eebfab73c329f666fb36499713ff5d8c835bef3b"
        },
        {
          "name": "read.onnx.gz",
          "size": 5685586,
          "sha": "eba637afb3c8c70e838cc15141fcf4e063ace16f6101688fe542d5732b7700e4"
        },
        {
          "name": "say.wasm.gz",
          "size": 57408,
          "sha": "f0bd7776f26946f3ce0dd32e0cdce5ddff85976fa6333fb8d6f68b3559ae5bf3"
        }
      ],
      "it": [
        {
          "name": "it.model.gz",
          "size": 23896929,
          "sha": "f670509ff3647201f384cac15e1140dbff791ccd75d37c12c96834bae94de41a"
        },
        {
          "name": "it.vocab.gz",
          "size": 411207,
          "sha": "c56be599bdeaa8f1794b5511973d7382a7835ba9ae3c726a3dacbfede0645323"
        }
      ],
      "fr": [
        {
          "name": "fr.model.gz",
          "size": 23820678,
          "sha": "7c4bf65f0e1b5190e3fe62baf34c07030eae16be95216661b48968d1ed58b314"
        },
        {
          "name": "fr.vocab.gz",
          "size": 413438,
          "sha": "7696b7e59ecaccfa9d08ef846200f0a60e3093866da9fd911bac858cb8baa9a4"
        }
      ],
      "de": [
        {
          "name": "de.model.gz",
          "size": 22957450,
          "sha": "da7aab14e7863527cafc8ebec1635eb5b5e3179a4a987001b05b8e3cd6bebd65"
        },
        {
          "name": "de.vocab.gz",
          "size": 417499,
          "sha": "dbd04c6597d884e320430490783e3e8fe6adb5a339cc8d19188aa42170ca55c4"
        }
      ],
      "to-de": [
        {
          "name": "to-de.model.gz",
          "size": 23600542,
          "sha": "0a195432e7c74b0937f1a420dae560015ff40ae2bbbe48faa4c7522d36c8e8a1"
        },
        {
          "name": "to-de.vocab.gz",
          "size": 417499,
          "sha": "dbd04c6597d884e320430490783e3e8fe6adb5a339cc8d19188aa42170ca55c4"
        }
      ],
      "to-it": [
        {
          "name": "to-it.model.gz",
          "size": 24407450,
          "sha": "a7053db4e4d88f52d380e432ef58d6d47272b9270eba594d8d547277ec98709d"
        },
        {
          "name": "to-it.vocab.gz",
          "size": 411207,
          "sha": "c56be599bdeaa8f1794b5511973d7382a7835ba9ae3c726a3dacbfede0645323"
        }
      ],
      "to-fr": [
        {
          "name": "to-fr.model.gz",
          "size": 23681088,
          "sha": "3bdabebbfa13d63fb741367d5de346dfb625ed06a479bc8e8da498cfbfe6f58b"
        },
        {
          "name": "to-fr.vocab.gz",
          "size": 413438,
          "sha": "7696b7e59ecaccfa9d08ef846200f0a60e3093866da9fd911bac858cb8baa9a4"
        }
      ]
    }
  };
  root.PACK = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof self !== "undefined" ? self : globalThis);
