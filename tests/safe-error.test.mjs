import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeValidationError} from '../lib/safe-error.ts';
test('validation errors remain useful while storage and driver diagnostics stay private',()=>{
 assert.equal(safeValidationError(new Error('Please select a property.'),'Retry'),'Please select a property.');
 for(const error of [Object.assign(new Error('ENOENT C:\\private\\secret'),{code:'ENOENT'}),Object.assign(new Error('Database operation'),{name:'MongoServerError'}),new Error('connection string mongodb://private'),null])assert.equal(safeValidationError(error,'Retry'),'Retry');
});
