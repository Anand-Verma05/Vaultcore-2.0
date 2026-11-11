const {z}=require('zod');

const accountIdParams=z.strictObject({
    id:z.uuid(),
});

module.exports={accountIdParams};