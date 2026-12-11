package edu.kahe.turf;

import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Cross-origin access for browser clients only. Empty ALLOWED_ORIGINS keeps
 * every cross-origin request blocked. The app sends no Origin header, so this
 * never affects it.
 */
@Configuration
class CorsConfig implements WebMvcConfigurer {
    private final List<String> origins;

    CorsConfig(@Value("${turf.allowed-origins:}") String allowedOrigins) {
        this.origins = Arrays.stream(allowedOrigins.split(","))
            .map(String::strip)
            .filter(origin -> !origin.isEmpty() && !origin.equals("*"))
            .toList();
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        if (origins.isEmpty()) return;
        registry.addMapping("/api/**")
            .allowedOrigins(origins.toArray(String[]::new))
            .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
            .allowedHeaders("Authorization", "Content-Type", "Idempotency-Key", "X-Turf-Rules-Agreed")
            .allowCredentials(true)
            .maxAge(3600);
    }
}
