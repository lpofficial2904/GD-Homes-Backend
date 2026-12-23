export function safeValidationError(error:unknown,fallback:string){
 if(!(error instanceof Error)||error.name!=='Error'||'code' in error||error.message.length>400)return fallback;
 if(!/^(Please |Enter |Select |Use |Upload |Each |PDF |The file |Published |Duplicate |Existing |Redirect |Reference |Location |Property |SEO |Indexing |Submit |Choose |This property |City |Unsupported |Invalid |Only |At least |A |Maximum |Too many |Expected )/.test(error.message))return fallback;
 if(/mongodb|password|credential|ENOENT|EACCES|ECONN|[A-Z]:\\|\/www\/|stack|connection string/i.test(error.message))return fallback;
 return error.message;
}
