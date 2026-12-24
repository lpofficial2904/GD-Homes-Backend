import helmet from 'helmet';
import cors from 'cors';
import {createHash} from 'node:crypto';
import {randomUUID} from 'node:crypto';
import type {Express,RequestHandler} from 'express';
import {storageMode} from '../lib/storage-config.ts';

type Bucket={count:number;expiresAt:Date};
export function memoryCounter(){const counts=new Map<string,Bucket>();return async(key:string,expiresAt:Date)=>{for(const[k,v]of counts)if(v.expiresAt.getTime()<=Date.now())counts.delete(k);const value=counts.get(key)||{count:0,expiresAt};value.count++;counts.set(key,value);return value.count;};}
const localCounter=memoryCounter();
let ready:Promise<unknown>|undefined;
export async function sharedCounter(key:string,expiresAt:Date){
 if(storageMode()!=='mongodb')return localCounter(key,expiresAt);
 const{getMongoDatabase}=await import('../lib/mongodb.ts');const db=await getMongoDatabase();
 ready??=db.collection('api_rate_limits').createIndex({expiresAt:1},{expireAfterSeconds:0}).catch(error=>{ready=undefined;throw error;});await ready;
 const collection=db.collection<{_id:string;count:number;expiresAt:Date}>('api_rate_limits');
 const value=await collection.findOneAndUpdate({_id:key},{$inc:{count:1},$setOnInsert:{expiresAt}},{upsert:true,returnDocument:'after'});return value!.count;
}
export function rateLimit(counter=sharedCounter):RequestHandler{return async(req,res,next)=>{
 const path=req.path,write=!['GET','HEAD','OPTIONS'].includes(req.method);
 if(!path.startsWith('/api/')||req.method==='OPTIONS'||path==='/api/health'||path.startsWith('/api/property-media/')||path==='/api/catalogue-events')return next();
 const limit=path.endsWith('/login')?10:path.includes('property-media')?30:path==='/api/enquiries'?12:path==='/api/properties'&&write?10:write?90:600;
 const window=60000,bucket=Math.floor(Date.now()/window),expiresAt=new Date((bucket+2)*window);
 // req.ip only trusts a proxy when explicitly configured below. No raw IP is persisted.
 const identity=createHash('sha256').update(req.ip||req.socket.remoteAddress||'unknown').digest('hex');
 const group=path.startsWith('/api/admin/')?'admin:'+(['login','password','media'].includes(path.split('/')[3])?path.split('/')[3]:'workspace'):path.split('/')[2];
 const key=`${identity}:${group}:${write?'write':'read'}:${bucket}`;
 try{const count=await counter(key,expiresAt);res.setHeader('RateLimit-Limit',limit);res.setHeader('RateLimit-Remaining',Math.max(0,limit-count));if(count>limit){res.setHeader('Retry-After',Math.ceil(((bucket+1)*window-Date.now())/1000));return res.status(429).json({error:'Too many requests. Please wait a minute and retry.'});}next();}
 catch{return res.status(503).json({error:'Request protection is temporarily unavailable. Please retry.'});}
};}
export function approvedBrowserOrigins(environment:NodeJS.ProcessEnv=process.env){
 const values=['https://gdhomes.in','https://www.gdhomes.in',environment.PUBLIC_SITE_URL||'',...(environment.ADMIN_ORIGIN||'http://localhost:3002,http://127.0.0.1:3002').split(','),...(environment.CORS_ORIGINS||'http://localhost:3000,http://127.0.0.1:3000').split(',')];
 const origins=new Set<string>();
 for(const value of values){try{const url=new URL(value.trim());if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)origins.add(url.origin);}catch{/* Ignore malformed configuration entries; never allow arbitrary request hosts. */}}
 return origins;
}
export function configureApiSecurity(app:Express,counter?:typeof sharedCounter){
 app.use((req,res,next)=>{const id=randomUUID();res.setHeader('X-Request-Id',id);res.on('finish',()=>{if(process.env.SECURITY_LOGGING!=='true')return;const admin=req.path.startsWith('/api/admin/');if(res.statusCode>=400||(admin&&!['GET','HEAD','OPTIONS'].includes(req.method)))console.info(JSON.stringify({event:'security_request',id,method:req.method,scope:admin?'admin':'public',status:res.statusCode,at:new Date().toISOString()}));});next();});
 const proxies=(process.env.TRUSTED_PROXY_CIDRS||'').split(',').map(value=>value.trim()).filter(Boolean);if(proxies.length)app.set('trust proxy',proxies);
 app.use(helmet({contentSecurityPolicy:false,strictTransportSecurity:process.env.ENABLE_HTTPS_HSTS==='true'?{maxAge:31536000}:false,crossOriginResourcePolicy:{policy:'cross-origin'}}));
 const allowed=approvedBrowserOrigins();
 app.use((req,res,next)=>{const origin=req.headers.origin;if(origin&&!allowed.has(origin)&&!['GET','HEAD','OPTIONS'].includes(req.method))return res.status(403).json({error:'Request origin is not allowed.'});next();});
 app.use(cors({origin:(origin,done)=>done(null,!origin||allowed.has(origin)),credentials:true,methods:['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','X-Admin-Request']}));
 app.use(rateLimit(counter));
}
