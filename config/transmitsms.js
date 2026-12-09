module.exports = {
    api: {
        // Development/load testing only: TRANSMITSMS_BASE_URL can point at a local stand-in that
        // accepts sends without delivering them (tools/eloqua/kudosity-mock.js). Ignored in
        // production so a stray variable can never redirect real customer sends.
        baseUrl: (process.env.NODE_ENV !== 'production' && process.env.TRANSMITSMS_BASE_URL)
            || 'https://api.transmitsms.com',
        timeout: 30000,
        headers: {
            'Content-Type': 'application/json'
        }
    },
    sms: {
        maxLength: 612, // 4 messages * 153 characters
        singleMessageLength: 160,
        concatenatedMessageLength: 153,
        defaultValidityPeriod: 24 // hours
    },
    endpoints: {
        sendSms: '/send-sms.json',
        getSmsResponses: '/get-sms-responses.json',
        getNumbers: '/get-numbers.json',
        getDeliveryStatus: '/get-delivery-status.json'
    }
};