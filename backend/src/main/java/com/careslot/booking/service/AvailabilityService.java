package com.careslot.booking.service;

import com.careslot.booking.dto.AvailabilityDtos.*;
import com.careslot.booking.entity.AvailabilityRule;
import com.careslot.booking.entity.Provider;
import com.careslot.booking.entity.TimeOff;
import com.careslot.booking.exception.BadRequestException;
import com.careslot.booking.exception.ResourceNotFoundException;
import com.careslot.booking.repository.AvailabilityRuleRepository;
import com.careslot.booking.repository.ProviderRepository;
import com.careslot.booking.repository.TimeOffRepository;
import com.careslot.booking.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AvailabilityService {

    private final ProviderRepository providerRepository;
    private final AvailabilityRuleRepository ruleRepository;
    private final TimeOffRepository timeOffRepository;

    @Transactional(readOnly = true)
    public List<AvailabilityRuleResponse> getRules(Long providerId) {
        ensureProviderExists(providerId);
        return ruleRepository.findByProviderIdOrderByDayOfWeekAscStartTimeAsc(providerId)
                .stream().map(this::toRuleResponse).toList();
    }

    @Transactional
    public List<AvailabilityRuleResponse> replaceRules(Long providerId, ReplaceRulesRequest request, UserPrincipal principal) {
        Provider provider = ensureCanManageProvider(providerId, principal);

        for (AvailabilityRuleRequest r : request.rules()) {
            if (!r.endTime().isAfter(r.startTime())) {
                throw new BadRequestException("End time must be after start time for " + r.dayOfWeek() + " (" + r.ruleType() + ").");
            }
        }

        ruleRepository.deleteByProviderId(providerId);
        ruleRepository.flush();

        List<AvailabilityRule> saved = request.rules().stream()
                .map(r -> ruleRepository.save(AvailabilityRule.builder()
                        .provider(provider)
                        .dayOfWeek(r.dayOfWeek())
                        .startTime(r.startTime())
                        .endTime(r.endTime())
                        .ruleType(r.ruleType())
                        .build()))
                .toList();

        return saved.stream().map(this::toRuleResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<TimeOffResponse> getTimeOff(Long providerId) {
        ensureProviderExists(providerId);
        return timeOffRepository.findByProviderIdOrderByStartAtAsc(providerId)
                .stream().map(this::toTimeOffResponse).toList();
    }

    @Transactional
    public TimeOffResponse addTimeOff(Long providerId, TimeOffRequest request, UserPrincipal principal) {
        Provider provider = ensureCanManageProvider(providerId, principal);
        if (!request.endAt().isAfter(request.startAt())) {
            throw new BadRequestException("Time off end must be after start.");
        }
        TimeOff saved = timeOffRepository.save(TimeOff.builder()
                .provider(provider)
                .startAt(request.startAt())
                .endAt(request.endAt())
                .reason(request.reason() != null ? request.reason().trim() : null)
                .build());
        return toTimeOffResponse(saved);
    }

    @Transactional
    public void deleteTimeOff(Long providerId, Long timeOffId, UserPrincipal principal) {
        ensureCanManageProvider(providerId, principal);
        TimeOff leave = timeOffRepository.findById(timeOffId)
                .orElseThrow(() -> new ResourceNotFoundException("Time off entry not found: " + timeOffId));
        if (!leave.getProvider().getId().equals(providerId)) {
            throw new BadRequestException("Time off entry does not belong to this provider.");
        }
        timeOffRepository.delete(leave);
    }

    private Provider ensureProviderExists(Long providerId) {
        return providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found: " + providerId));
    }

    private Provider ensureCanManageProvider(Long providerId, UserPrincipal principal) {
        Provider provider = ensureProviderExists(providerId);
        boolean isAdmin = "ADMIN".equals(principal.getRole());
        boolean isSelf = provider.getUser().getId().equals(principal.getId());
        if (!isAdmin && !isSelf) {
            throw new AccessDeniedException("You can only modify your own availability schedule.");
        }
        return provider;
    }

    private AvailabilityRuleResponse toRuleResponse(AvailabilityRule r) {
        return new AvailabilityRuleResponse(r.getId(), r.getProvider().getId(), r.getDayOfWeek(), r.getStartTime(), r.getEndTime(), r.getRuleType());
    }

    private TimeOffResponse toTimeOffResponse(TimeOff t) {
        return new TimeOffResponse(t.getId(), t.getProvider().getId(), t.getStartAt(), t.getEndAt(), t.getReason());
    }
}
