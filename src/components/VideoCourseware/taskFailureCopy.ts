export const taskFailureCopy=(error:string,editing=false)=>{
 if(/未接入|不支持|版本已变化|请补全/.test(error))return error;
 if(editing&&error.includes('完整执行次数已用尽'))return '这次修改未能完成。可以尝试减少修改项，分几次提交。';
 return '抱歉，我遇到了一点小问题😔 请您稍等片刻后重试，或者换个方式描述您的需求，我会努力帮您解决！';
};
