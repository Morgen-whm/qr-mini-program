export default definePageConfig({
  navigationBarTitleText: '我的会员',
  // 支付后开通可能滞后，允许下拉重新向服务端校验
  enablePullDownRefresh: true,
});
