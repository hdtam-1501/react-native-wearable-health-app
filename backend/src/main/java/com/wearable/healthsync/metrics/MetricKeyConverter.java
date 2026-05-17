package com.wearable.healthsync.metrics;

import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

@Component
class MetricKeyConverter implements Converter<String, MetricKey> {

    @Override
    public MetricKey convert(String source) {
        return MetricKey.fromApiName(source);
    }
}
