package edu.kahe.turf;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class AdminAccess implements WebMvcConfigurer {
    private final HttpSupport http;

    AdminAccess(HttpSupport http) {
        this.http = http;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                http.read(request, "admin", actor -> null);
                return true;
            }
        }).addPathPatterns("/api/admin/**");
    }
}
