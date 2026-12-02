import {compare} from './regimes.mjs';
self.onmessage=({data})=>{const coarse=compare(data,128),fine=compare(data,512);self.postMessage({coarse,fine})};
